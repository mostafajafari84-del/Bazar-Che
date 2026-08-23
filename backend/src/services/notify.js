const { pool } = require('../db');

/**
 * Sends the post-trade identity-reveal message to one party. Never throws:
 * a delivery failure (e.g. user blocked the bot) is logged and flips
 * `is_reachable` to false, but must never prevent the trade from being
 * considered final or block notifying the other party.
 */
async function sendSafe(bot, telegramId, text, userId) {
  try {
    await bot.telegram.sendMessage(telegramId, text);
  } catch (err) {
    console.error(`Failed to notify telegram_id=${telegramId} (user #${userId}):`, err.message);
    await pool.query('UPDATE users SET is_reachable = false WHERE id = $1', [userId]);
  }
}

/**
 * Notifies both parties of a confirmed trade with the counterparty's trade
 * code. Identity is revealed here for the first time - never before this.
 */
async function notifyTradeParties(bot, trade) {
  if (!bot) return;

  const { rows } = await pool.query('SELECT id, telegram_id, trade_code FROM users WHERE id IN ($1, $2)', [
    trade.buyer_id,
    trade.seller_id,
  ]);
  const buyer = rows.find((r) => r.id === trade.buyer_id);
  const seller = rows.find((r) => r.id === trade.seller_id);
  if (!buyer || !seller) return;

  const buyerText = `خرید ${trade.qty} گرم با قیمت ${trade.price} از مشتری کد ${seller.trade_code} انجام شد.`;
  const sellerText = `فروش ${trade.qty} گرم با قیمت ${trade.price} به مشتری کد ${buyer.trade_code} انجام شد.`;

  await Promise.allSettled([
    sendSafe(bot, buyer.telegram_id, buyerText, buyer.id),
    sendSafe(bot, seller.telegram_id, sellerText, seller.id),
  ]);
}

module.exports = { notifyTradeParties };
