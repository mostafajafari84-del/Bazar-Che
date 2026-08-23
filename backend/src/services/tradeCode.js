const { pool } = require('../db');

function randomDigits(n) {
  const min = Math.pow(10, n - 1);
  const max = Math.pow(10, n) - 1;
  return String(min + Math.floor(Math.random() * (max - min + 1)));
}

/**
 * Generates a short unique trade code. Starts with 3 digits (100-999) and
 * widens to 4 digits if the 3-digit space is ever exhausted.
 */
async function generateTradeCode() {
  for (let attempt = 0; attempt < 30; attempt++) {
    const code = randomDigits(3);
    const { rows } = await pool.query('SELECT 1 FROM users WHERE trade_code=$1', [code]);
    if (!rows.length) return code;
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = randomDigits(4);
    const { rows } = await pool.query('SELECT 1 FROM users WHERE trade_code=$1', [code]);
    if (!rows.length) return code;
  }
  throw new Error('unable to generate a unique trade code');
}

module.exports = { generateTradeCode };
