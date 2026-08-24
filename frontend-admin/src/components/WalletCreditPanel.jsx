import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SOURCE_LABEL = {
  usdt_deposit: 'واریز تتر',
  physical_gold: 'تحویل فیزیکی طلا',
  admin_adjustment: 'اصلاحیه ادمین',
};

export default function WalletCreditPanel({ user, onClose, onChanged }) {
  const [source, setSource] = useState('usdt_deposit');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function refreshTx() {
    try {
      setTransactions(await api.walletTransactions(user.id));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refreshTx();
  }, [user.id]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.walletCredit(user.id, { source, amount: Number(amount), note });
      setAmount('');
      setNote('');
      await refreshTx();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>افزودن اعتبار — {user.display_name} (کد {user.trade_code})</h3>
          <button onClick={onClose}>بستن</button>
        </div>

        <form className="inline-form-vertical" onSubmit={submit}>
          <label>
            منبع
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="usdt_deposit">واریز تتر</option>
              <option value="physical_gold">تحویل فیزیکی طلا</option>
              <option value="admin_adjustment">اصلاحیه ادمین</option>
            </select>
          </label>
          <label>
            مبلغ (تومان)
            <input type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <label>
            یادداشت
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً شماره تراکنش تتر یا وزن طلا" />
          </label>
          <button type="submit" className="unblock" disabled={loading}>
            {loading ? 'در حال ثبت...' : 'ثبت اعتبار'}
          </button>
          {error && <div className="error">{error}</div>}
        </form>

        <h4>تاریخچه تراکنش‌های این کاربر</h4>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>نوع</th>
                <th>منبع</th>
                <th>مبلغ</th>
                <th>یادداشت</th>
                <th>ثبت‌شده توسط</th>
                <th>زمان</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className={t.type === 'credit' ? 'positive' : 'negative'}>{t.type === 'credit' ? 'واریز' : 'برداشت'}</td>
                  <td>{SOURCE_LABEL[t.source] || t.source}</td>
                  <td>{Number(t.amount).toLocaleString('fa-IR')}</td>
                  <td>{t.note || '—'}</td>
                  <td>{t.created_by_admin_username}</td>
                  <td>{new Date(t.created_at).toLocaleString('fa-IR')}</td>
                </tr>
              ))}
              {!transactions.length && (
                <tr>
                  <td colSpan="6" className="muted">هنوز تراکنشی ثبت نشده است.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
