const jwt = require('jsonwebtoken');
const config = require('../config');
const { pool } = require('../db');
const { AppError } = require('../errors');

/**
 * Requires a valid customer JWT (issued by /auth/telegram or /auth/dev).
 * Attaches req.user = { id, telegram_id, trade_code, display_name, status, ... }.
 * Banned users are rejected outright; `pending`/`rejected` users are let
 * through (so they can see their own status in the app) but are blocked
 * from trading by the separate `requireActive` middleware below.
 */
async function customerAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'نیاز به ورود دارید');

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new AppError(401, 'نشست شما منقضی شده است');
    }
    if (payload.role !== 'customer') throw new AppError(401, 'نیاز به ورود دارید');

    const { rows } = await pool.query(
      `SELECT id, telegram_id, trade_code, display_name, status, referred_by, is_banned, is_reachable, balance_cache
       FROM users WHERE id = $1`,
      [payload.sub]
    );
    if (!rows.length) throw new AppError(401, 'کاربر یافت نشد');
    if (rows[0].is_banned) throw new AppError(403, 'حساب شما مسدود شده است');

    req.user = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Blocks trading actions (placing/taking orders) for anyone whose
 * membership isn't `active` yet - enforced server-side per rule 1.1, not
 * just hidden in the UI. Use after `customerAuth`.
 */
function requireActive(req, res, next) {
  if (req.user.status !== 'active') {
    return next(
      new AppError(
        403,
        req.user.status === 'pending'
          ? 'حساب شما هنوز توسط ضامن یا ادمین تایید نشده است'
          : 'حساب شما تایید نشده است'
      )
    );
  }
  next();
}

module.exports = { customerAuth, requireActive };
