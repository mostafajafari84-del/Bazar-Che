const { AppError } = require('../errors');
const { getSetting } = require('../services/settings');

/**
 * Blocks placing/taking orders while the admin has paused the market
 * (circuit breaker, e.g. for a severe price swing or an active dispute).
 * The order book itself stays viewable - only trading interaction is
 * disabled. Cancelling an existing order is deliberately NOT gated by
 * this, so customers can still pull their own orders during a pause.
 */
async function requireMarketOpen(req, res, next) {
  try {
    const paused = (await getSetting('market_paused')) === 'true';
    if (paused) throw new AppError(423, 'بازار موقتاً متوقف است');
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireMarketOpen };
