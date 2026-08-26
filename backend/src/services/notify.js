const { pool } = require('../db');

/**
 * Real-identity reveal shown after a trade completes. Prefers the Telegram
 * @username (most recognizable, tappable in Telegram); falls back to
 * first_name with a note that there's no public username; falls back to
 * the trade code in the rare case neither is available.
 */
function identity(user) {
  if (user.telegram_username) return `@${user.telegram_username}`;
  if (user.first_name) return `${user.first_name} (بدون یوزرنیم عمومی)`;
  return `کاربر با کد ${user.trade_code}`;
}

/**
 * Sends a message to one party. Never throws: a delivery failure (e.g. user
 * blocked the bot) is logged and flips `is_reachable` to false, but must
 * never prevent the trade from being considered final or block notifying
 * the other party.
 */
async function sendSafe(bot, telegramId, text, userId, extra) {
  try {
    await bot.telegram.sendMessage(telegramId, text, extra);
  } catch (err) {
    console.error(`Failed to notify telegram_id=${telegramId} (user #${userId}):`, err.message);
    await pool.query('UPDATE users SET is_reachable = false WHERE id = $1', [userId]);
  }
}

/**
 * Notifies both parties of a confirmed trade, revealing the counterparty's
 * real Telegram identity for the first time (rule 5) - never before this.
 */
async function notifyTradeParties(bot, trade) {
  if (!bot) return;

  const { rows } = await pool.query('SELECT * FROM users WHERE id IN ($1, $2)', [trade.buyer_id, trade.seller_id]);
  const buyer = rows.find((r) => r.id === trade.buyer_id);
  const seller = rows.find((r) => r.id === trade.seller_id);
  if (!buyer || !seller) return;

  // Shown in kg / price-per-mesghal to match what the customer just saw in
  // the order form and order book (rules 2 and 3) - grams/per-gram would be
  // a confusing unit switch mid-flow.
  const qtyKg = (Number(trade.qty) / 1000).toString();
  const buyerText = `خرید ${qtyKg} کیلوگرم با قیمت هر مثقال ${Number(trade.price_per_mesghal).toLocaleString('fa-IR')} تومان از ${identity(seller)} انجام شد.`;
  const sellerText = `فروش ${qtyKg} کیلوگرم با قیمت هر مثقال ${Number(trade.price_per_mesghal).toLocaleString('fa-IR')} تومان به ${identity(buyer)} انجام شد.`;

  await Promise.allSettled([
    sendSafe(bot, buyer.telegram_id, buyerText, buyer.id),
    sendSafe(bot, seller.telegram_id, sellerText, seller.id),
  ]);
}

module.exports = { notifyTradeParties, identity, sendSafe };
