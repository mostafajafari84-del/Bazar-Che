const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../errors');
const { verifyTelegramInitData } = require('../utils/telegramAuth');
const { findOrCreateUser } = require('../telegramBot');

const router = express.Router();

function issueToken(user) {
  return jwt.sign({ sub: user.id, role: 'customer' }, config.jwtSecret, { expiresIn: '30d' });
}

/**
 * Real login path: the Mini App sends the raw `initData` string Telegram
 * gives it on launch. We verify its HMAC signature with BOT_TOKEN (never
 * trust the client-decoded fields directly) and issue our own JWT.
 */
router.post('/telegram', async (req, res, next) => {
  try {
    const { initData } = req.body;
    if (!initData) throw new AppError(400, 'initData الزامی است');

    const tgUser = verifyTelegramInitData(initData, config.botToken);
    if (!tgUser || !tgUser.id) throw new AppError(401, 'اعتبارسنجی تلگرام ناموفق بود');

    const user = await findOrCreateUser(tgUser.id);
    if (user.is_banned) throw new AppError(403, 'حساب شما مسدود شده است');

    res.json({ token: issueToken(user), trade_code: user.trade_code });
  } catch (err) {
    next(err);
  }
});

/**
 * Development-only fallback for testing outside of real Telegram, since a
 * Mini App can only be launched from inside the Telegram client. Never
 * enabled in production.
 */
router.post('/dev', async (req, res, next) => {
  try {
    if (config.nodeEnv === 'production') throw new AppError(404, 'یافت نشد');
    const { telegram_id } = req.body;
    if (!telegram_id) throw new AppError(400, 'telegram_id الزامی است');

    const user = await findOrCreateUser(Number(telegram_id));
    if (user.is_banned) throw new AppError(403, 'حساب شما مسدود شده است');

    res.json({ token: issueToken(user), trade_code: user.trade_code });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
