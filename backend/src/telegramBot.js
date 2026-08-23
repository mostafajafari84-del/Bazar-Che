const { Telegraf, Markup } = require('telegraf');
const config = require('./config');
const { pool } = require('./db');
const { generateTradeCode } = require('./services/tradeCode');

let bot = null;

function getBot() {
  return bot;
}

async function findOrCreateUser(telegramId) {
  const existing = await pool.query('SELECT * FROM users WHERE telegram_id = $1', [telegramId]);
  if (existing.rows.length) {
    const user = existing.rows[0];
    if (!user.is_reachable) {
      await pool.query('UPDATE users SET is_reachable = true WHERE id = $1', [user.id]);
      user.is_reachable = true;
    }
    return user;
  }
  const code = await generateTradeCode();
  const inserted = await pool.query(
    'INSERT INTO users (telegram_id, trade_code) VALUES ($1, $2) RETURNING *',
    [telegramId, code]
  );
  return inserted.rows[0];
}

function initBot() {
  if (!config.botToken) {
    console.warn('BOT_TOKEN is not set — Telegram bot will not start.');
    return null;
  }

  bot = new Telegraf(config.botToken);

  bot.start(async (ctx) => {
    try {
      const user = await findOrCreateUser(ctx.from.id);
      if (user.is_banned) {
        await ctx.reply('حساب شما توسط مدیریت مسدود شده است.');
        return;
      }
      const text = `به بورس خصوصی خوش آمدید!\nکد معاملاتی شما: ${user.trade_code}\n\nاین کد پس از هر معامله به طرف مقابل نمایش داده می‌شود.`;
      if (config.webappUrl) {
        await ctx.reply(text, Markup.inlineKeyboard([Markup.button.webApp('ورود به بازار', config.webappUrl)]));
      } else {
        await ctx.reply(text);
      }
    } catch (err) {
      console.error('Error handling /start:', err);
      await ctx.reply('خطایی رخ داد، لطفاً دوباره تلاش کنید.');
    }
  });

  bot.catch((err) => console.error('Telegraf error:', err));

  bot.launch().then(() => console.log('Telegram bot launched.'));

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));

  return bot;
}

module.exports = { initBot, getBot, findOrCreateUser };
