import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function CustomerList() {
  const [customers, setCustomers] = useState([]);
  const [newCode, setNewCode] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setCustomers(await api.customers());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function addCustomer(e) {
    e.preventDefault();
    setError('');
    try {
      await api.addCustomer(newCode.trim());
      setNewCode('');
      refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleBlock(customer) {
    setError('');
    try {
      if (customer.blocked) await api.unblockCustomer(customer.trade_code);
      else await api.blockCustomer(customer.trade_code);
      refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <h3>لیست مشتری‌ها</h3>
      <p className="muted small">مسدودکردن یک کد فقط روی معاملات شما با آن کد اثر می‌گذارد.</p>

      <form className="inline-form" onSubmit={addCustomer}>
        <input placeholder="افزودن با کد معاملاتی" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
        <button type="submit">افزودن</button>
      </form>

      {error && <div className="error">{error}</div>}

      <ul className="customer-list">
        {customers.map((c) => (
          <li key={c.id}>
            <div className="customer-list-info">
              <span>کد {c.trade_code}</span>
              {c.revealed ? (
                <>
                  <span className="muted small">{c.display_name}</span>
                  <span className="muted small">ضامن: {c.guarantor || 'نامشخص'}</span>
                </>
              ) : (
                <span className="muted small">هنوز معامله‌ای نداشته‌اید — هویت فاش نشده</span>
              )}
            </div>
            <button className={c.blocked ? 'unblock' : 'block'} onClick={() => toggleBlock(c)}>
              {c.blocked ? 'رفع مسدودی' : 'مسدود کردن'}
            </button>
          </li>
        ))}
        {!customers.length && <li className="muted">هنوز مشتری‌ای ثبت نشده است.</li>}
      </ul>
    </div>
  );
}
