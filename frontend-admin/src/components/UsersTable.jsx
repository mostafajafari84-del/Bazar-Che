import React from 'react';
import { api } from '../api';

const STATUS_LABEL = {
  pending: 'در انتظار تایید',
  active: 'فعال',
  rejected: 'رد شده',
};

export default function UsersTable({ users, onChanged, onCredit }) {
  async function toggleBan(user) {
    if (user.is_banned) await api.unbanUser(user.id);
    else await api.banUser(user.id);
    onChanged();
  }

  return (
    <div className="card">
      <h3>کاربران ({users.length})</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>شناسه</th>
              <th>Telegram ID</th>
              <th>یوزرنیم</th>
              <th>نام</th>
              <th>کد معاملاتی</th>
              <th>عضویت</th>
              <th>ضامن</th>
              <th>اعتبار</th>
              <th>در دسترس</th>
              <th>مسدود ادمین</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.telegram_id}</td>
                <td>{u.telegram_username ? `@${u.telegram_username}` : '—'}</td>
                <td>{u.display_name || '—'}</td>
                <td>{u.trade_code}</td>
                <td>
                  <span className={u.status === 'active' ? 'positive' : u.status === 'rejected' ? 'negative' : ''}>
                    {STATUS_LABEL[u.status] || u.status}
                  </span>
                  {u.approved_by && <span className="muted small"> ({u.approved_by === 'admin' ? 'تایید ادمین' : 'تایید ضامن'})</span>}
                </td>
                <td>
                  {u.guarantor_trade_code
                    ? `${u.guarantor_display_name} (کد ${u.guarantor_trade_code})`
                    : u.approved_by === 'admin'
                      ? 'بدون ضامن — تایید مستقیم ادمین'
                      : '—'}
                </td>
                <td>{Number(u.balance_cache || 0).toLocaleString('fa-IR')}</td>
                <td>{u.is_reachable ? 'بله' : 'خیر'}</td>
                <td>{u.is_banned ? <span className="negative">مسدود</span> : <span className="positive">آزاد</span>}</td>
                <td className="actions">
                  <button className={u.is_banned ? 'unblock' : 'block'} onClick={() => toggleBan(u)}>
                    {u.is_banned ? 'رفع مسدودی' : 'مسدود کردن'}
                  </button>
                  <button onClick={() => onCredit?.(u)}>افزودن اعتبار</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
