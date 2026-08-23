const express = require('express');
const { pool } = require('../db');
const { AppError } = require('../errors');
const { customerAuth } = require('../middleware/customerAuth');
const { computeSummary } = require('../services/summary');

const router = express.Router();

router.get('/', customerAuth, async (req, res) => {
  res.json({
    trade_code: req.user.trade_code,
    is_reachable: req.user.is_reachable,
  });
});

router.get('/summary', customerAuth, async (req, res, next) => {
  try {
    res.json(await computeSummary(req.user.id));
  } catch (err) {
    next(err);
  }
});

router.get('/trades', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT t.id, t.price, t.qty, t.settlement_mode, t.transfer_type, t.created_at,
              CASE WHEN t.buyer_id = $1 THEN 'buy' ELSE 'sell' END AS side,
              cp.trade_code AS counterparty_code
       FROM trades t
       JOIN users cp ON cp.id = CASE WHEN t.buyer_id = $1 THEN t.seller_id ELSE t.buyer_id END
       WHERE t.buyer_id = $1 OR t.seller_id = $1
       ORDER BY t.id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * The personal "customer list": union of everyone the user has ever traded
 * with, plus anyone they manually added by trade code, with each entry's
 * block status (which only affects this user's own future matches).
 */
router.get('/customers', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.trade_code,
              EXISTS(SELECT 1 FROM blocklist b WHERE b.blocker_id = $1 AND b.blocked_id = u.id) AS blocked
       FROM users u
       WHERE u.id IN (
         SELECT seller_id FROM trades WHERE buyer_id = $1
         UNION
         SELECT buyer_id FROM trades WHERE seller_id = $1
         UNION
         SELECT contact_id FROM contacts WHERE owner_id = $1
         UNION
         SELECT blocked_id FROM blocklist WHERE blocker_id = $1
       )
       ORDER BY u.trade_code`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

async function findUserByCode(tradeCode) {
  const { rows } = await pool.query('SELECT id, trade_code FROM users WHERE trade_code = $1', [tradeCode]);
  return rows[0] || null;
}

router.post('/customers', customerAuth, async (req, res, next) => {
  try {
    const { trade_code } = req.body;
    if (!trade_code) throw new AppError(400, 'کد معاملاتی الزامی است');
    const target = await findUserByCode(trade_code);
    if (!target) throw new AppError(404, 'کد معاملاتی یافت نشد');
    if (target.id === req.user.id) throw new AppError(400, 'نمی‌توانید خودتان را اضافه کنید');

    await pool.query(
      'INSERT INTO contacts (owner_id, contact_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, target.id]
    );
    res.status(201).json({ id: target.id, trade_code: target.trade_code, blocked: false });
  } catch (err) {
    next(err);
  }
});

router.post('/customers/:code/block', customerAuth, async (req, res, next) => {
  try {
    const target = await findUserByCode(req.params.code);
    if (!target) throw new AppError(404, 'کد معاملاتی یافت نشد');
    if (target.id === req.user.id) throw new AppError(400, 'درخواست نامعتبر است');

    await pool.query(
      'INSERT INTO blocklist (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, target.id]
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/customers/:code/unblock', customerAuth, async (req, res, next) => {
  try {
    const target = await findUserByCode(req.params.code);
    if (!target) throw new AppError(404, 'کد معاملاتی یافت نشد');

    await pool.query('DELETE FROM blocklist WHERE blocker_id = $1 AND blocked_id = $2', [
      req.user.id,
      target.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
