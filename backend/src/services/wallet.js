const { pool } = require('../db');
const { AppError } = require('../errors');

const TYPES = ['credit', 'debit'];
const SOURCES = ['usdt_deposit', 'physical_gold', 'admin_adjustment'];

/**
 * Records one wallet ledger entry and atomically updates the user's cached
 * balance in the same transaction (row-locked, so concurrent admin actions
 * on the same user can't race each other). This is the only way
 * `users.balance_cache` is ever written.
 */
async function addWalletTransaction({ userId, type, source, amount, note, adminUsername }) {
  if (!TYPES.includes(type)) throw new AppError(400, 'نوع تراکنش نامعتبر است');
  if (!SOURCES.includes(source)) throw new AppError(400, 'منبع تراکنش نامعتبر است');
  const amountInt = Number(amount);
  if (!Number.isInteger(amountInt) || amountInt <= 0) throw new AppError(400, 'مبلغ نامعتبر است');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const userRes = await client.query('SELECT id, balance_cache FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (!userRes.rows.length) throw new AppError(404, 'کاربر یافت نشد');

    const delta = type === 'credit' ? amountInt : -amountInt;
    const newBalance = Number(userRes.rows[0].balance_cache) + delta;

    const txRes = await client.query(
      `INSERT INTO wallet_transactions (user_id, type, source, amount, note, created_by_admin_username)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [userId, type, source, amountInt, note || null, adminUsername]
    );
    await client.query('UPDATE users SET balance_cache = $1 WHERE id = $2', [newBalance, userId]);
    await client.query('COMMIT');

    return { transaction: txRes.rows[0], balance: newBalance };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { addWalletTransaction, TYPES, SOURCES };
