const jwt = require('jsonwebtoken');
const config = require('../config');
const { pool } = require('../db');
const { AppError } = require('../errors');

/**
 * Requires a valid customer JWT (issued by /auth/telegram or /auth/dev).
 * Attaches req.user = { id, telegram_id, trade_code, is_banned }.
 * Banned users are rejected outright.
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
      'SELECT id, telegram_id, trade_code, is_banned, is_reachable FROM users WHERE id = $1',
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

module.exports = { customerAuth };
