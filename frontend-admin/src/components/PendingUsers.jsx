import React from 'react';
import { api } from '../api';

export default function PendingUsers({ users, onChanged }) {
  const pending = users.filter((u) => u.status === 'pending');

  async function approve(user) {
    await api.approveUser(user.id);
    onChanged();
  }

  async function reject(user) {
    await api.rejectUser(user.id);
    onChanged();
  }

  if (!pending.length) {
    return (
      <div className="card">
        <h3>کاربران در انتظار تایید</h3>
        <p className="muted">در حال حاضر کاربری در انتظار تایید نیست.</p>
      </div>
    );
  }

  return (
    <div className="card highlight">
      <h3>کاربران در انتظار تایید ({pending.length})</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>کد معاملاتی</th>
              <th>نام</th>
              <th>یوزرنیم</th>
              <th>Telegram ID</th>
              <th>ضامن پیشنهادی</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {pending.map((u) => (
              <tr key={u.id}>
                <td>{u.trade_code}</td>
                <td>{u.display_name}</td>
                <td>{u.telegram_username ? `@${u.telegram_username}` : '—'}</td>
                <td>{u.telegram_id}</td>
                <td>
                  {u.guarantor_trade_code
                    ? `${u.guarantor_display_name} (کد ${u.guarantor_trade_code})`
                    : 'بدون ضامن — نیاز به تایید مستقیم ادمین'}
                </td>
                <td className="actions">
                  <button className="unblock" onClick={() => approve(u)}>
                    تایید
                  </button>
                  <button className="block" onClick={() => reject(u)}>
                    رد
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
