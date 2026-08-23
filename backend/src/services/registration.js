const { pool } = require('../db');
const { generateTradeCode } = require('./tradeCode');

function findUserByTelegramId(telegramId) {
  return pool.query('SELECT * FROM users WHERE telegram_id = $1', [telegramId]).then((r) => r.rows[0] || null);
}

function findUserById(id) {
  return pool.query('SELECT * FROM users WHERE id = $1', [id]).then((r) => r.rows[0] || null);
}

function findUserByTradeCode(tradeCode) {
  return pool.query('SELECT * FROM users WHERE trade_code = $1', [tradeCode]).then((r) => r.rows[0] || null);
}

/**
 * Keeps telegram_username/first_name fresh. These are display-only fields
 * for the admin panel and must never be used for business logic (block
 * checks, ownership, etc.) - telegram_id is the only stable identifier.
 */
async function touchProfile(telegramId, { username, firstName }) {
  await pool.query(
    'UPDATE users SET telegram_username = $2, first_name = $3 WHERE telegram_id = $1',
    [telegramId, username || null, firstName || null]
  );
}

/**
 * Creates a brand-new user in `pending` status. Registration (collecting
 * display_name and an optional guarantor trade code) happens entirely in
 * the bot conversation, so this is only ever called from there.
 */
async function createPendingUser({ telegramId, username, firstName, displayName, referredById }) {
  const tradeCode = await generateTradeCode();
  const { rows } = await pool.query(
    `INSERT INTO users (telegram_id, trade_code, telegram_username, first_name, display_name, status, referred_by)
     VALUES ($1, $2, $3, $4, $5, 'pending', $6) RETURNING *`,
    [telegramId, tradeCode, username || null, firstName || null, displayName, referredById || null]
  );
  return rows[0];
}

async function approveUser(userId, approvedBy) {
  const { rows } = await pool.query(
    `UPDATE users SET status = 'active', approved_by = $2, approved_at = NOW()
     WHERE id = $1 AND status = 'pending' RETURNING *`,
    [userId, approvedBy]
  );
  return rows[0] || null;
}

async function rejectUser(userId) {
  const { rows } = await pool.query(
    `UPDATE users SET status = 'rejected' WHERE id = $1 AND status = 'pending' RETURNING *`,
    [userId]
  );
  return rows[0] || null;
}

module.exports = {
  findUserByTelegramId,
  findUserById,
  findUserByTradeCode,
  touchProfile,
  createPendingUser,
  approveUser,
  rejectUser,
};
