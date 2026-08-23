const { pool } = require('../db');

/**
 * Builds the fully anonymous order book: grouped by settlement_mode, then by
 * side, sorted by best price first (highest for buy, lowest for sell).
 * Owner identity is never selected here, so it can never leak by accident.
 */
async function getOrderbook() {
  const { rows } = await pool.query(
    `SELECT id, side, settlement_mode, transfer_type, price, remaining, created_at
     FROM orders
     WHERE status = 'open' AND remaining > 0
     ORDER BY settlement_mode, side, price, created_at`
  );

  const grouped = {};
  for (const r of rows) {
    grouped[r.settlement_mode] ??= { buy: [], sell: [] };
    grouped[r.settlement_mode][r.side].push({
      id: r.id,
      transfer_type: r.transfer_type,
      price: Number(r.price),
      remaining: Number(r.remaining),
    });
  }
  for (const mode of Object.keys(grouped)) {
    grouped[mode].buy.sort((a, b) => b.price - a.price);
    grouped[mode].sell.sort((a, b) => a.price - b.price);
  }
  return grouped;
}

module.exports = { getOrderbook };
