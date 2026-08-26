const { pool } = require('../db');
const { AppError } = require('../errors');
const { notifyTradeParties, identity } = require('./notify');
const { getBot } = require('../telegramBot');
const ws = require('../ws');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function randomHoldMs() {
  return 2000 + Math.floor(Math.random() * 1000); // 2-3s "matching in progress" hold
}

/**
 * Restores a previously-reserved quantity back onto an order, reopening it
 * if it had been marked filled by the reservation. No-ops if the order was
 * cancelled (by its owner or an admin) while the reservation was pending.
 */
async function restoreReservation(orderId, qty) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    const order = rows[0];
    if (order && order.status !== 'cancelled') {
      const restored = round2(Number(order.remaining) + qty);
      await client.query('UPDATE orders SET remaining = $1, status = $2 WHERE id = $3', [
        restored,
        'open',
        orderId,
      ]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Takes `qty` grams from an open order. This is the single atomic entry
 * point for the matching engine described in the spec:
 *
 *  1. Inside a short DB transaction (row locked with SELECT ... FOR UPDATE),
 *     immediately reserve the requested qty by decrementing `remaining` so
 *     no one else can take the same units concurrently. Commit right away
 *     so the row lock is not held for the multi-second hold below.
 *  2. Hold for ~2-3 seconds (UX pacing, mirrors a fast Telegram bot flow).
 *  3. Re-check the taker is still an approved ('active') member, block state
 *     (both directions), and ban state for both users.
 *  4. If clear: insert the trade, notify both parties over Telegram
 *     (revealing real identity for the first time), and broadcast live
 *     updates. If any check fails: restore the reservation and reject with
 *     a generic message that reveals nothing about why or who.
 */
async function takeOrder(orderId, takerId, qtyRaw) {
  const qty = round2(Number(qtyRaw));
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new AppError(400, 'مقدار درخواستی نامعتبر است');
  }

  let order;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!rows.length) throw new AppError(404, 'سفارش یافت نشد');
    order = rows[0];

    if (order.status !== 'open') throw new AppError(409, 'این سفارش دیگر در دسترس نیست');
    if (order.owner_id === takerId) throw new AppError(400, 'نمی‌توانید سفارش خودتان را بردارید');

    const remaining = Number(order.remaining);
    if (qty > remaining) throw new AppError(400, 'مقدار درخواستی بیشتر از حجم باقی‌مانده است');

    const newRemaining = round2(remaining - qty);
    const newStatus = newRemaining <= 0 ? 'filled' : 'open';
    await client.query('UPDATE orders SET remaining = $1, status = $2 WHERE id = $3', [
      newRemaining,
      newStatus,
      orderId,
    ]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));

  await sleep(randomHoldMs());

  const usersRes = await pool.query('SELECT * FROM users WHERE id IN ($1, $2)', [order.owner_id, takerId]);
  const owner = usersRes.rows.find((u) => u.id === order.owner_id);
  const taker = usersRes.rows.find((u) => u.id === takerId);

  const blockRes = await pool.query(
    `SELECT 1 FROM blocklist WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1`,
    [order.owner_id, takerId]
  );
  const isBlocked = blockRes.rows.length > 0;
  const isBanned = Boolean(owner?.is_banned || taker?.is_banned);
  const takerNotActive = taker?.status !== 'active';

  if (isBlocked || isBanned || takerNotActive) {
    await restoreReservation(orderId, qty);
    ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));
    throw new AppError(403, 'این معامله برای شما قابل انجام نیست');
  }

  const ownerIsSeller = order.side === 'sell';
  const buyerId = ownerIsSeller ? takerId : order.owner_id;
  const sellerId = ownerIsSeller ? order.owner_id : takerId;

  const tradeRes = await pool.query(
    `INSERT INTO trades (order_id, buyer_id, seller_id, price, price_per_mesghal, qty, settlement_mode, transfer_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [orderId, buyerId, sellerId, order.price, order.price_per_mesghal, qty, order.settlement_mode, order.transfer_type]
  );
  const trade = tradeRes.rows[0];

  notifyTradeParties(getBot(), trade).catch((e) => console.error('notifyTradeParties failed:', e.message));
  ws.broadcastOrderbook().catch((e) => console.error('broadcastOrderbook failed:', e.message));
  ws.broadcastLastTrade(trade.price, trade.price_per_mesghal, trade.created_at);
  ws.pushSummaryToAllConnected().catch((e) => console.error('pushSummaryToAllConnected failed:', e.message));

  const counterpartyId = buyerId === takerId ? sellerId : buyerId;
  const counterparty = usersRes.rows.find((u) => u.id === counterpartyId) || owner;

  return {
    trade_id: trade.id,
    price: Number(trade.price),
    price_per_mesghal: Number(trade.price_per_mesghal),
    qty: Number(trade.qty),
    side: buyerId === takerId ? 'buy' : 'sell',
    counterparty_code: counterparty.trade_code,
    counterparty_identity: identity(counterparty),
  };
}

module.exports = { takeOrder };
