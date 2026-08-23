const express = require('express');
const { pool } = require('../db');
const { AppError } = require('../errors');
const { customerAuth, requireActive } = require('../middleware/customerAuth');
const { takeOrder } = require('../services/matchingEngine');
const ws = require('../ws');

const router = express.Router();

const SIDES = ['buy', 'sell'];
const SETTLEMENT_MODES = ['روز', 'فردا'];
const TRANSFER_TYPES = ['with', 'without'];

router.post('/', customerAuth, requireActive, async (req, res, next) => {
  try {
    const { side, settlement_mode, transfer_type, price, total_volume } = req.body;

    if (!SIDES.includes(side)) throw new AppError(400, 'نوع سفارش نامعتبر است');
    if (!SETTLEMENT_MODES.includes(settlement_mode)) throw new AppError(400, 'حالت تسویه نامعتبر است');
    if (!TRANSFER_TYPES.includes(transfer_type)) throw new AppError(400, 'نوع انتقال نامعتبر است');

    const priceInt = Number(price);
    const volume = Number(total_volume);
    if (!Number.isInteger(priceInt) || priceInt <= 0) throw new AppError(400, 'قیمت نامعتبر است');
    if (!Number.isFinite(volume) || volume <= 0) throw new AppError(400, 'حجم نامعتبر است');

    const { rows } = await pool.query(
      `INSERT INTO orders (owner_id, side, settlement_mode, transfer_type, price, total_volume, remaining)
       VALUES ($1, $2, $3, $4, $5, $6, $6) RETURNING id, side, settlement_mode, transfer_type, price, total_volume, remaining, status, created_at`,
      [req.user.id, side, settlement_mode, transfer_type, priceInt, volume]
    );

    ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// Note: no requireActive guard here on purpose. An inactive taker is one of
// the four conditions matchingEngine.takeOrder() re-checks *after* the 2-3s
// hold, alongside blocks/bans, so every rejection reason takes the same
// amount of time and gives the same generic message - an early guard here
// would let the response timing itself leak the rejection reason.
router.post('/:id/take', customerAuth, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const { qty } = req.body;
    if (!orderId) throw new AppError(400, 'شناسه سفارش نامعتبر است');

    const result = await takeOrder(orderId, req.user.id, qty);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', customerAuth, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (!rows.length) throw new AppError(404, 'سفارش یافت نشد');
    const order = rows[0];
    if (order.owner_id !== req.user.id) throw new AppError(403, 'دسترسی غیرمجاز');
    if (order.status !== 'open') throw new AppError(409, 'این سفارش قابل لغو نیست');

    await pool.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [orderId]);
    ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
