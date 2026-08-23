import React from 'react';

export default function TradesTable({ trades }) {
  return (
    <div className="card">
      <h3>تاریخچه معاملات ({trades.length})</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>شناسه</th>
              <th>خریدار (کد)</th>
              <th>فروشنده (کد)</th>
              <th>قیمت</th>
              <th>مقدار</th>
              <th>تسویه</th>
              <th>انتقال</th>
              <th>زمان</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id}>
                <td>{t.id}</td>
                <td>{t.buyer_trade_code} ({t.buyer_telegram_id})</td>
                <td>{t.seller_trade_code} ({t.seller_telegram_id})</td>
                <td>{Number(t.price).toLocaleString('fa-IR')}</td>
                <td>{t.qty}</td>
                <td>{t.settlement_mode}</td>
                <td>{t.transfer_type === 'with' ? 'با حواله' : 'بی‌حواله'}</td>
                <td>{new Date(t.created_at).toLocaleString('fa-IR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
