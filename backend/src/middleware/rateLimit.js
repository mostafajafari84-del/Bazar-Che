const { AppError } = require('../errors');

/**
 * Simple in-memory per-user rate limiter (fixed window). Good enough for a
 * single-process app guarding against spam/abuse on order create/take/
 * cancel - not meant to be exact under a multi-instance deployment, which
 * would need a shared store (Redis) instead.
 */
function rateLimit({ max, windowMs, message }) {
  const hits = new Map(); // userId -> { count, resetAt }

  return (req, res, next) => {
    const userId = req.user?.id;
    if (!userId) return next();

    const now = Date.now();
    let entry = hits.get(userId);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(userId, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      return next(new AppError(429, message || 'تعداد درخواست‌ها بیش از حد مجاز است، کمی صبر کنید'));
    }
    next();
  };
}

module.exports = { rateLimit };
