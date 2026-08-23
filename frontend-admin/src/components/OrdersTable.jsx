import React from 'react';
import { api } from '../api';

export default function OrdersTable({ orders, onChanged }) {
  async function cancel(order) {
    await api.cancelOrder(order.id);
    onChanged();
  }

  return (
    <div className="card">
      <h3>سفارش‌ها ({orders.length})</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>شناسه</th>
              <th>مالک (کد)</th>
              <th>نام مالک</th>
              <th>یوزرنیم مالک</th>
              <th>Telegram ID مالک</th>
              <th>نوع</th>
              <th>تسویه</th>
              <th>انتقال</th>
              <th>قیمت</th>
              <th>باقی‌مانده / کل</th>
              <th>وضعیت</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.owner_trade_code}</td>
                <td>{o.owner_display_name || '—'}</td>
                <td>{o.owner_telegram_username ? `@${o.owner_telegram_username}` : '—'}</td>
                <td>{o.owner_telegram_id}</td>
                <td className={o.side === 'buy' ? 'positive' : 'negative'}>{o.side === 'buy' ? 'خرید' : 'فروش'}</td>
                <td>{o.settlement_mode}</td>
                <td>{o.transfer_type === 'with' ? 'با حواله' : 'بی‌حواله'}</td>
                <td>{Number(o.price).toLocaleString('fa-IR')}</td>
                <td>{o.remaining} / {o.total_volume}</td>
                <td>{o.status}</td>
                <td>
                  {o.status === 'open' && (
                    <button className="block" onClick={() => cancel(o)}>
                      لغو
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
