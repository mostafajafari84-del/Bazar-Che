const { pool } = require('../db');

/**
 * Builds the order book: grouped by settlement_mode, then by side, sorted
 * by best price first (highest for buy, lowest for sell). Each order shows
 * its owner's trade_code - like an auction paddle number, everyone sees
 * "code 245" bid a price, but never the real identity behind it. Real
 * identity (owner_id, telegram_id, username) is never selected here.
 */
async function getOrderbook() {
  const { rows } = await pool.query(
    `SELECT o.id, o.side, o.settlement_mode, o.transfer_type, o.price, o.price_per_mesghal, o.remaining, o.created_at,
            u.trade_code
     FROM orders o
     JOIN users u ON u.id = o.owner_id
     WHERE o.status = 'open' AND o.remaining > 0
     ORDER BY o.settlement_mode, o.side, o.price, o.created_at`
  );

  const grouped = {};
  for (const r of rows) {
    grouped[r.settlement_mode] ??= { buy: [], sell: [] };
    grouped[r.settlement_mode][r.side].push({
      id: r.id,
      trade_code: r.trade_code,
      transfer_type: r.transfer_type,
      // `price` (per-gram) drives sort order below since it's the
      // canonical matching-priority field, unaffected by later changes to
      // the mesghal ratio; only price_per_mesghal is sent to customers.
      price: Number(r.price),
      price_per_mesghal: r.price_per_mesghal !== null ? Number(r.price_per_mesghal) : null,
      remaining: Number(r.remaining),
    });
  }
  for (const mode of Object.keys(grouped)) {
    grouped[mode].buy.sort((a, b) => b.price - a.price);
    grouped[mode].sell.sort((a, b) => a.price - b.price);
  }
  for (const mode of Object.keys(grouped)) {
    for (const side of ['buy', 'sell']) {
      for (const o of grouped[mode][side]) delete o.price; // internal sort key only, not for customer display
    }
  }
  return grouped;
}

module.exports = { getOrderbook };
