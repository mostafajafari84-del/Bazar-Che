import React from 'react';
import { api } from '../api';

function guarantorLabel(tradeCode, approvedBy) {
  if (tradeCode) return `کد ${tradeCode}`;
  if (approvedBy === 'admin') return 'بدون ضامن — تایید مستقیم ادمین';
  return '—';
}

export default function TradesTable({ trades, onChanged }) {
  async function markDefault(trade, party) {
    await api.markDefault(trade.id, party);
    onChanged();
  }

  return (
    <div className="card">
      <h3>تاریخچه معاملات ({trades.length})</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>شناسه</th>
              <th>خریدار</th>
              <th>ضامن خریدار</th>
              <th>فروشنده</th>
              <th>ضامن فروشنده</th>
              <th>قیمت</th>
              <th>مقدار</th>
              <th>تسویه</th>
              <th>انتقال</th>
              <th>زمان</th>
              <th>وضعیت نکول</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id} className={t.is_defaulted ? 'row-defaulted' : ''}>
                <td>{t.id}</td>
                <td>
                  {t.buyer_display_name} (کد {t.buyer_trade_code})
                  {t.buyer_telegram_username && <div className="muted small">@{t.buyer_telegram_username}</div>}
                </td>
                <td>{guarantorLabel(t.buyer_guarantor_trade_code, t.buyer_approved_by)}</td>
                <td>
                  {t.seller_display_name} (کد {t.seller_trade_code})
                  {t.seller_telegram_username && <div className="muted small">@{t.seller_telegram_username}</div>}
                </td>
                <td>{guarantorLabel(t.seller_guarantor_trade_code, t.seller_approved_by)}</td>
                <td>{Number(t.price).toLocaleString('fa-IR')}</td>
                <td>{t.qty}</td>
                <td>{t.settlement_mode}</td>
                <td>{t.transfer_type === 'with' ? 'با حواله' : 'بی‌حواله'}</td>
                <td>{new Date(t.created_at).toLocaleString('fa-IR')}</td>
                <td>
                  {t.is_defaulted ? (
                    <span className="negative">نکول توسط کد {t.defaulted_by_trade_code}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td className="actions">
                  {!t.is_defaulted && (
                    <>
                      <button className="block" onClick={() => markDefault(t, 'buyer')}>
                        خریدار نکول کرد
                      </button>
                      <button className="block" onClick={() => markDefault(t, 'seller')}>
                        فروشنده نکول کرد
                      </button>
                    </>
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
