const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { pool } = require('../db');
const { AppError } = require('../errors');
const { adminAuth } = require('../middleware/adminAuth');
const { approveUser, rejectUser } = require('../services/registration');
const { notifyAdminDecision } = require('../telegramBot');
const { getSettings, setSetting } = require('../services/settings');
const { addWalletTransaction } = require('../services/wallet');
const ws = require('../ws');

const router = express.Router();

// Simple credential check for the MVP. Kept as its own route so it can
// later be swapped for a DB-backed admin table + 2FA without touching the
// rest of the admin API (all of which only cares about the issued JWT).
router.post('/login', (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (username !== config.adminUsername || password !== config.adminPassword) {
      throw new AppError(401, 'نام کاربری یا رمز عبور نادرست است');
    }
    const token = jwt.sign({ role: 'admin', username }, config.jwtSecret, { expiresIn: '12h' });
    res.json({ token });
  } catch (err) {
    next(err);
  }
});

// Full user list, including membership status and guarantor - the same
// dataset backs both the "users" table and the "pending approvals" section
// in the admin frontend (filtered client-side by status).
router.get('/users', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.telegram_id, u.telegram_username, u.first_name, u.display_name,
              u.trade_code, u.status, u.approved_by, u.approved_at,
              u.is_reachable, u.is_banned, u.balance_cache, u.created_at,
              g.id AS guarantor_id, g.trade_code AS guarantor_trade_code, g.display_name AS guarantor_display_name
       FROM users u
       LEFT JOIN users g ON g.id = u.referred_by
       ORDER BY u.id DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/users/:id/ban', adminAuth, async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET is_banned = true WHERE id = $1', [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/users/:id/unban', adminAuth, async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET is_banned = false WHERE id = $1', [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Independent of the guarantor path (section 1.1, path 2) - always
// available, even if the user proposed no guarantor or their guarantor
// never responded.
router.post('/users/:id/approve', adminAuth, async (req, res, next) => {
  try {
    const user = await approveUser(Number(req.params.id), 'admin');
    if (!user) throw new AppError(409, 'این کاربر در وضعیت در انتظار تایید نیست');
    notifyAdminDecision(user, true).catch((e) => console.error('notifyAdminDecision failed:', e.message));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/users/:id/reject', adminAuth, async (req, res, next) => {
  try {
    const user = await rejectUser(Number(req.params.id));
    if (!user) throw new AppError(409, 'این کاربر در وضعیت در انتظار تایید نیست');
    notifyAdminDecision(user, false).catch((e) => console.error('notifyAdminDecision failed:', e.message));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Full, non-anonymized view of every order - admin only.
router.get('/orders', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, u.telegram_id AS owner_telegram_id, u.telegram_username AS owner_telegram_username,
              u.display_name AS owner_display_name, u.trade_code AS owner_trade_code
       FROM orders o
       JOIN users u ON u.id = o.owner_id
       ORDER BY o.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/orders/:id/cancel', adminAuth, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (!rows.length) throw new AppError(404, 'سفارش یافت نشد');
    if (rows[0].status !== 'open') throw new AppError(409, 'این سفارش قابل لغو نیست');

    await pool.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [orderId]);
    ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Full trade history with real identities on both sides, plus each side's
// guarantor - so if a trade defaults, the admin immediately knows who to
// contact (rule 9).
router.get('/trades', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT t.*,
              b.trade_code AS buyer_trade_code, b.telegram_id AS buyer_telegram_id,
              b.telegram_username AS buyer_telegram_username, b.display_name AS buyer_display_name,
              b.approved_by AS buyer_approved_by, bg.trade_code AS buyer_guarantor_trade_code,
              s.trade_code AS seller_trade_code, s.telegram_id AS seller_telegram_id,
              s.telegram_username AS seller_telegram_username, s.display_name AS seller_display_name,
              s.approved_by AS seller_approved_by, sg.trade_code AS seller_guarantor_trade_code,
              d.trade_code AS defaulted_by_trade_code
       FROM trades t
       JOIN users b ON b.id = t.buyer_id
       JOIN users s ON s.id = t.seller_id
       LEFT JOIN users bg ON bg.id = b.referred_by
       LEFT JOIN users sg ON sg.id = s.referred_by
       LEFT JOIN users d ON d.id = t.defaulted_by
       ORDER BY t.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Marks a trade as defaulted (nekool) by one of its two parties, so the
// admin can immediately see whose guarantor to pursue (rule 9).
router.post('/trades/:id/default', adminAuth, async (req, res, next) => {
  try {
    const tradeId = Number(req.params.id);
    const { party } = req.body; // 'buyer' | 'seller'
    if (!['buyer', 'seller'].includes(party)) throw new AppError(400, 'party باید buyer یا seller باشد');

    const { rows } = await pool.query('SELECT * FROM trades WHERE id = $1', [tradeId]);
    if (!rows.length) throw new AppError(404, 'معامله یافت نشد');
    const trade = rows[0];
    const defaultedUserId = party === 'buyer' ? trade.buyer_id : trade.seller_id;

    await pool.query('UPDATE trades SET is_defaulted = true, defaulted_by = $1 WHERE id = $2', [
      defaultedUserId,
      tradeId,
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Platform-wide tunables: the USDT deposit address/network shown to
// customers, the mesghal<->gram ratio used to price orders, the min/max
// order size guardrail, and the market-pause circuit breaker - grouped
// under one small "settings" screen rather than a separate endpoint per
// concern, since they're all just admin-editable key/value pairs.
const SETTINGS_KEYS = [
  'usdt_wallet_address',
  'usdt_wallet_network',
  'mesghal_to_gram',
  'min_order_kg',
  'max_order_kg',
  'market_paused',
];

router.get('/settings', adminAuth, async (req, res, next) => {
  try {
    res.json(await getSettings(SETTINGS_KEYS));
  } catch (err) {
    next(err);
  }
});

router.put('/settings', adminAuth, async (req, res, next) => {
  try {
    for (const key of SETTINGS_KEYS) {
      if (req.body[key] === undefined) continue;
      const value = String(req.body[key]);
      if (['mesghal_to_gram', 'min_order_kg', 'max_order_kg'].includes(key)) {
        if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
          throw new AppError(400, `مقدار ${key} نامعتبر است`);
        }
      }
      if (key === 'market_paused' && !['true', 'false'].includes(value)) {
        throw new AppError(400, 'مقدار market_paused باید true یا false باشد');
      }
      await setSetting(key, value);
    }
    res.json(await getSettings(SETTINGS_KEYS));
  } catch (err) {
    next(err);
  }
});

// Manually-verified wallet credit (USDT deposit or physical gold handoff) -
// no on-chain monitoring in this version, per the wallet feature's spec.
router.post('/users/:id/wallet-credit', adminAuth, async (req, res, next) => {
  try {
    const { source, amount, note } = req.body;
    const result = await addWalletTransaction({
      userId: Number(req.params.id),
      type: 'credit',
      source,
      amount,
      note,
      adminUsername: req.admin.username,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/users/:id/wallet-transactions', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM wallet_transactions WHERE user_id = $1 ORDER BY id DESC`,
      [Number(req.params.id)]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const s = value instanceof Date ? value.toISOString() : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows, columns) {
  const header = columns.map((c) => csvEscape(c.label)).join(',');
  const lines = rows.map((r) => columns.map((c) => csvEscape(c.value(r))).join(','));
  return [header, ...lines].join('\r\n');
}

const TRADE_CSV_COLUMNS = [
  { label: 'trade_id', value: (t) => t.id },
  { label: 'created_at', value: (t) => t.created_at },
  { label: 'buyer_trade_code', value: (t) => t.buyer_trade_code },
  { label: 'buyer_name', value: (t) => t.buyer_display_name },
  { label: 'seller_trade_code', value: (t) => t.seller_trade_code },
  { label: 'seller_name', value: (t) => t.seller_display_name },
  { label: 'price_per_gram_toman', value: (t) => t.price },
  { label: 'price_per_mesghal_toman', value: (t) => t.price_per_mesghal },
  { label: 'qty_grams', value: (t) => t.qty },
  { label: 'settlement_mode', value: (t) => t.settlement_mode },
  { label: 'transfer_type', value: (t) => t.transfer_type },
  { label: 'is_defaulted', value: (t) => t.is_defaulted },
  { label: 'defaulted_by_trade_code', value: (t) => t.defaulted_by_trade_code },
];

// CSV export of the full trade history (optionally date-bounded) for
// accounting/archival - the same dataset as GET /trades, just as a
// downloadable file instead of JSON.
router.get('/trades/export', adminAuth, async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const conditions = [];
    const params = [];
    if (from) {
      params.push(from);
      conditions.push(`t.created_at >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      conditions.push(`t.created_at <= $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await pool.query(
      `SELECT t.*,
              b.trade_code AS buyer_trade_code, b.display_name AS buyer_display_name,
              s.trade_code AS seller_trade_code, s.display_name AS seller_display_name,
              d.trade_code AS defaulted_by_trade_code
       FROM trades t
       JOIN users b ON b.id = t.buyer_id
       JOIN users s ON s.id = t.seller_id
       LEFT JOIN users d ON d.id = t.defaulted_by
       ${where}
       ORDER BY t.created_at DESC`,
      params
    );

    const csv = toCsv(rows, TRADE_CSV_COLUMNS);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="trades-${Date.now()}.csv"`);
    res.send('﻿' + csv); // BOM so Excel opens UTF-8 (Persian names) correctly
  } catch (err) {
    next(err);
  }
});

module.exports = router;
