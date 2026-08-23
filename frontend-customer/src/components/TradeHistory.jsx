import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function TradeHistory() {
  const [trades, setTrades] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.trades().then(setTrades).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="card">
      <h3>تاریخچه معاملات</h3>
      {error && <div className="error">{error}</div>}
      <ul className="trade-history">
        {trades.map((t) => (
          <li key={t.id}>
            <span className={t.side === 'buy' ? 'positive' : 'negative'}>{t.side === 'buy' ? 'خرید' : 'فروش'}</span>
            <span>{t.qty} گرم</span>
            <span>{Number(t.price).toLocaleString('fa-IR')} تومان</span>
            <span className="muted small">با کد {t.counterparty_code}</span>
            {t.is_defaulted && <span className="negative small">نکول‌شده</span>}
          </li>
        ))}
        {!trades.length && <li className="muted">هنوز معامله‌ای ثبت نشده است.</li>}
      </ul>
    </div>
  );
}
