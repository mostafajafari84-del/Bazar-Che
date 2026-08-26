const express = require('express');
const { pool } = require('../db');
const { AppError } = require('../errors');
const { customerAuth, requireActive } = require('../middleware/customerAuth');
const { requireMarketOpen } = require('../middleware/marketControl');
const { rateLimit } = require('../middleware/rateLimit');
const { takeOrder } = require('../services/matchingEngine');
const { getSetting, getSettings } = require('../services/settings');
const ws = require('../ws');

const router = express.Router();

const SIDES = ['buy', 'sell'];
const SETTLEMENT_MODES = ['روز', 'فردا'];
const TRANSFER_TYPES = ['with', 'without'];

// 10 requests/minute/user on order create, take, and cancel - enough for
// normal trading, tight enough to blunt spam/scripted abuse.
const orderActionRateLimit = rateLimit({ max: 10, windowMs: 60_000 });

// Customers think in mesghal (per the 705-karat gold this platform always
// trades) and kilograms; the matching engine, trades table, and PnL math
// all stay in the original per-gram/gram units untouched. This is the only
// place that converts between the two, using the admin-adjustable
// mesghal_to_gram ratio - see README for the full formula.
router.post('/', customerAuth, orderActionRateLimit, requireActive, requireMarketOpen, async (req, res, next) => {
  try {
    const { side, settlement_mode, transfer_type, price_per_mesghal, total_volume } = req.body;

    if (!SIDES.includes(side)) throw new AppError(400, 'نوع سفارش نامعتبر است');
    if (!SETTLEMENT_MODES.includes(settlement_mode)) throw new AppError(400, 'حالت تسویه نامعتبر است');
    if (!TRANSFER_TYPES.includes(transfer_type)) throw new AppError(400, 'نوع انتقال نامعتبر است');

    const priceMesghalInt = Number(price_per_mesghal);
    const volume = Number(total_volume);
    if (!Number.isInteger(priceMesghalInt) || priceMesghalInt <= 0) throw new AppError(400, 'قیمت نامعتبر است');
    if (!Number.isFinite(volume) || volume <= 0) throw new AppError(400, 'حجم نامعتبر است');

    const { min_order_kg: minKg, max_order_kg: maxKg } = await getSettings(['min_order_kg', 'max_order_kg']);
    const minGrams = Number(minKg) * 1000;
    const maxGrams = Number(maxKg) * 1000;
    if (volume < minGrams) throw new AppError(400, `حجم سفارش نمی‌تواند کمتر از ${minKg} کیلوگرم باشد`);
    if (volume > maxGrams) throw new AppError(400, `حجم سفارش نمی‌تواند بیشتر از ${maxKg} کیلوگرم باشد`);

    const mesghalToGram = Number(await getSetting('mesghal_to_gram'));
    const pricePerGram = Math.round(priceMesghalInt / mesghalToGram);
    if (!Number.isFinite(pricePerGram) || pricePerGram <= 0) throw new AppError(400, 'قیمت نامعتبر است');

    const { rows } = await pool.query(
      `INSERT INTO orders (owner_id, side, settlement_mode, transfer_type, price, price_per_mesghal, total_volume, remaining)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
       RETURNING id, side, settlement_mode, transfer_type, price, price_per_mesghal, total_volume, remaining, status, created_at`,
      [req.user.id, side, settlement_mode, transfer_type, pricePerGram, priceMesghalInt, volume]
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
// requireMarketOpen IS fine as an early guard though: "the market is
// paused" is global state, not tied to a specific counterparty, so
// rejecting it immediately leaks nothing relationship-specific.
router.post('/:id/take', customerAuth, orderActionRateLimit, requireMarketOpen, async (req, res, next) => {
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

router.post('/:id/cancel', customerAuth, orderActionRateLimit, async (req, res, next) => {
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
