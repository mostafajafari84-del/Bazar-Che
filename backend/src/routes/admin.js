const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { pool } = require('../db');
const { AppError } = require('../errors');
const { adminAuth } = require('../middleware/adminAuth');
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

router.get('/users', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, telegram_id, trade_code, is_reachable, is_banned, created_at FROM users ORDER BY id DESC'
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

// Full, non-anonymized view of every order - admin only.
router.get('/orders', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, u.telegram_id AS owner_telegram_id, u.trade_code AS owner_trade_code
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

router.get('/trades', adminAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT t.*, b.trade_code AS buyer_trade_code, b.telegram_id AS buyer_telegram_id,
              s.trade_code AS seller_trade_code, s.telegram_id AS seller_telegram_id
       FROM trades t
       JOIN users b ON b.id = t.buyer_id
       JOIN users s ON s.id = t.seller_id
       ORDER BY t.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
