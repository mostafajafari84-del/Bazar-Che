const { pool } = require('../db');

/**
 * Computes a user's trading summary from `trades`, entirely on the backend
 * so it stays reliable/auditable. Realized P&L uses the weighted-average
 * method; unrealized P&L (for any open position) is marked against the
 * price of the most recent trade in the *entire* market, not just this
 * user's own trades.
 */
async function computeSummary(userId) {
  const { rows } = await pool.query(
    `SELECT buyer_id, seller_id, price, qty FROM trades
     WHERE buyer_id = $1 OR seller_id = $1
     ORDER BY id`,
    [userId]
  );

  let buyQty = 0;
  let buyValue = 0;
  let buyCount = 0;
  let sellQty = 0;
  let sellValue = 0;
  let sellCount = 0;

  for (const t of rows) {
    const qty = Number(t.qty);
    const price = Number(t.price);
    if (t.buyer_id === userId) {
      buyQty += qty;
      buyValue += qty * price;
      buyCount += 1;
    }
    if (t.seller_id === userId) {
      sellQty += qty;
      sellValue += qty * price;
      sellCount += 1;
    }
  }

  const avgBuyPrice = buyQty > 0 ? buyValue / buyQty : null;
  const avgSellPrice = sellQty > 0 ? sellValue / sellQty : null;
  const matchedQty = Math.min(buyQty, sellQty);
  const realizedPnl =
    avgBuyPrice !== null && avgSellPrice !== null ? (avgSellPrice - avgBuyPrice) * matchedQty : 0;

  const openQtySigned = round2(buyQty - sellQty);

  const lastTradeRes = await pool.query('SELECT price FROM trades ORDER BY id DESC LIMIT 1');
  const lastMarketPrice = lastTradeRes.rows.length ? Number(lastTradeRes.rows[0].price) : null;

  let positionSide = null;
  let unrealizedPnl = 0;
  let openQty = 0;

  if (openQtySigned > 0) {
    positionSide = 'buy';
    openQty = openQtySigned;
    unrealizedPnl = lastMarketPrice !== null ? (lastMarketPrice - avgBuyPrice) * openQty : 0;
  } else if (openQtySigned < 0) {
    positionSide = 'sell';
    openQty = Math.abs(openQtySigned);
    unrealizedPnl = lastMarketPrice !== null ? (avgSellPrice - lastMarketPrice) * openQty : 0;
  }

  return {
    totalTrades: buyCount + sellCount,
    buyCount,
    sellCount,
    buyQty: round2(buyQty),
    sellQty: round2(sellQty),
    avgBuyPrice: avgBuyPrice !== null ? round2(avgBuyPrice) : null,
    avgSellPrice: avgSellPrice !== null ? round2(avgSellPrice) : null,
    realizedPnl: round2(realizedPnl),
    positionSide,
    openQty: round2(openQty),
    lastMarketPrice,
    unrealizedPnl: round2(unrealizedPnl),
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = { computeSummary };
