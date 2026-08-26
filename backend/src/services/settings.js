const { pool } = require('../db');

const DEFAULTS = {
  usdt_wallet_address: '',
  usdt_wallet_network: 'TRC20',
  // Not a pure weight conversion: the market quotes this platform's price
  // per mesghal of 705-karat gold, but gram prices are quoted at 750-karat
  // (18k), so this also folds in that karat gap. See migration 004.
  mesghal_to_gram: '4.331708',
  min_order_kg: '0.5',
  max_order_kg: '50',
  market_paused: 'false',
};

async function getSetting(key) {
  const { rows } = await pool.query('SELECT value FROM platform_settings WHERE key = $1', [key]);
  return rows.length ? rows[0].value : DEFAULTS[key] ?? null;
}

async function getSettings(keys) {
  const { rows } = await pool.query('SELECT key, value FROM platform_settings WHERE key = ANY($1)', [keys]);
  const found = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const result = {};
  for (const key of keys) result[key] = found[key] ?? DEFAULTS[key] ?? null;
  return result;
}

async function setSetting(key, value) {
  await pool.query(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, value]
  );
}

module.exports = { getSetting, getSettings, setSetting, DEFAULTS };
