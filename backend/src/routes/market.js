const express = require('express');
const { pool } = require('../db');
const { customerAuth } = require('../middleware/customerAuth');
const { getOrderbook } = require('../services/orderbook');
const { getSettings } = require('../services/settings');

const router = express.Router();

// Anonymous order book - never includes owner identity.
router.get('/orderbook', customerAuth, async (req, res, next) => {
  try {
    const book = await getOrderbook();
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// Public (customer-facing) platform settings needed to interpret prices and
// trading rules in the order form/book - not the wallet address (that's
// account-scoped, via GET /me/wallet).
router.get('/settings', customerAuth, async (req, res, next) => {
  try {
    const s = await getSettings(['mesghal_to_gram', 'min_order_kg', 'max_order_kg', 'market_paused']);
    res.json({
      mesghal_to_gram: Number(s.mesghal_to_gram),
      min_order_kg: Number(s.min_order_kg),
      max_order_kg: Number(s.max_order_kg),
      market_paused: s.market_paused === 'true',
    });
  } catch (err) {
    next(err);
  }
});

// Last 30 market trades (price only, oldest first) for the price chart.
// Shows price_per_mesghal to match the rest of the customer-facing UI.
router.get('/recent-trades', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT price_per_mesghal, created_at FROM trades ORDER BY id DESC LIMIT 30`
    );
    res.json(
      rows.reverse().map((r) => ({ price_per_mesghal: Number(r.price_per_mesghal), created_at: r.created_at }))
    );
  } catch (err) {
    next(err);
  }
});

// Today's high/low/volume/count from the market's trade history.
router.get('/daily-stats', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT MAX(price_per_mesghal) AS high, MIN(price_per_mesghal) AS low,
              COALESCE(SUM(qty), 0) AS total_qty, COUNT(*) AS trade_count
       FROM trades WHERE created_at >= date_trunc('day', NOW())`
    );
    const r = rows[0];
    res.json({
      high: r.high !== null ? Number(r.high) : null,
      low: r.low !== null ? Number(r.low) : null,
      total_volume_kg: Number(r.total_qty) / 1000,
      trade_count: Number(r.trade_count),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
