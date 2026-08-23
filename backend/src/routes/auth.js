const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../errors');
const { verifyTelegramInitData } = require('../utils/telegramAuth');
const { pool } = require('../db');
const { findUserByTelegramId } = require('../services/registration');
const { generateTradeCode } = require('../services/tradeCode');

const router = express.Router();

function issueToken(user) {
  return jwt.sign({ sub: user.id, role: 'customer' }, config.jwtSecret, { expiresIn: '30d' });
}

/**
 * Real login path: the Mini App sends the raw `initData` string Telegram
 * gives it on launch. We verify its HMAC signature with BOT_TOKEN (never
 * trust the client-decoded fields directly) and issue our own JWT.
 *
 * Registration itself (display name + optional guarantor) only happens
 * through the bot's conversational /start flow, since it's inherently a
 * multi-turn exchange - so this route never auto-creates a user. If the
 * Telegram user hasn't registered yet, it tells them to message the bot.
 */
router.post('/telegram', async (req, res, next) => {
  try {
    const { initData } = req.body;
    if (!initData) throw new AppError(400, 'initData الزامی است');

    const tgUser = verifyTelegramInitData(initData, config.botToken);
    if (!tgUser || !tgUser.id) throw new AppError(401, 'اعتبارسنجی تلگرام ناموفق بود');

    const user = await findUserByTelegramId(tgUser.id);
    if (!user) {
      throw new AppError(404, 'ابتدا باید در بات تلگرام دستور /start را بزنید تا ثبت‌نام شوید.');
    }
    if (user.is_banned) throw new AppError(403, 'حساب شما مسدود شده است');

    res.json({ token: issueToken(user), trade_code: user.trade_code, status: user.status });
  } catch (err) {
    next(err);
  }
});

/**
 * Development-only fallback for testing outside of real Telegram, since a
 * Mini App can only be launched from inside the Telegram client and the
 * real registration flow lives entirely in the bot conversation. This
 * shortcut creates an already-active test user, bypassing the guarantor /
 * admin approval flow entirely. Never enabled in production.
 */
router.post('/dev', async (req, res, next) => {
  try {
    if (config.nodeEnv === 'production') throw new AppError(404, 'یافت نشد');
    const { telegram_id } = req.body;
    if (!telegram_id) throw new AppError(400, 'telegram_id الزامی است');

    let user = await findUserByTelegramId(Number(telegram_id));
    if (!user) {
      const code = await generateTradeCode();
      const { rows } = await pool.query(
        `INSERT INTO users (telegram_id, trade_code, display_name, status, approved_by, approved_at)
         VALUES ($1, $2, $3, 'active', 'admin', NOW()) RETURNING *`,
        [Number(telegram_id), code, `کاربر آزمایشی ${telegram_id}`]
      );
      user = rows[0];
    }
    if (user.is_banned) throw new AppError(403, 'حساب شما مسدود شده است');

    res.json({ token: issueToken(user), trade_code: user.trade_code, status: user.status });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
