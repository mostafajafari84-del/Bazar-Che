import React, { useEffect, useState } from 'react';
import { api } from '../api';

const SOURCE_LABEL = {
  usdt_deposit: 'واریز تتر',
  physical_gold: 'تحویل فیزیکی طلا',
  admin_adjustment: 'اصلاحیه ادمین',
};

export default function WalletCard() {
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.wallet().then(setWallet).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="card error">{error}</div>;
  if (!wallet) return null;

  return (
    <div className="card wallet-card">
      <h3>اعتبار من</h3>
      <div className="wallet-balance">{Number(wallet.balance).toLocaleString('fa-IR')} تومان</div>

      <div className="wallet-deposit-info">
        <div className="muted small">برای افزایش اعتبار، به آدرس زیر تتر واریز کنید و سپس به ادمین اطلاع دهید:</div>
        <div className="wallet-address">{wallet.usdt_wallet_address || 'هنوز تنظیم نشده است'}</div>
        <div className="muted small">شبکه: {wallet.usdt_wallet_network}</div>
      </div>

      <h4>تاریخچه تراکنش‌ها</h4>
      <ul className="wallet-tx-list">
        {wallet.transactions.map((t) => (
          <li key={t.id}>
            <span className={t.type === 'credit' ? 'positive' : 'negative'}>
              {t.type === 'credit' ? '+' : '-'}
              {Number(t.amount).toLocaleString('fa-IR')} تومان
            </span>
            <span className="muted small">{SOURCE_LABEL[t.source] || t.source}</span>
            {t.note && <span className="muted small">{t.note}</span>}
          </li>
        ))}
        {!wallet.transactions.length && <li className="muted">هنوز تراکنشی ثبت نشده است.</li>}
      </ul>
    </div>
  );
}
