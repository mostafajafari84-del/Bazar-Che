const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../errors');

function adminAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'نیاز به ورود ادمین دارید');

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new AppError(401, 'نشست ادمین منقضی شده است');
    }
    if (payload.role !== 'admin') throw new AppError(403, 'دسترسی غیرمجاز');

    req.admin = { username: payload.username };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { adminAuth };
