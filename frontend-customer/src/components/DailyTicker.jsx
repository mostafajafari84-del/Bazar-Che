import React from 'react';

export default function DailyTicker({ stats }) {
  if (!stats) return null;

  return (
    <div className="card daily-ticker">
      <div>
        <div className="muted small">بالاترین امروز</div>
        <div>{stats.high !== null ? `${stats.high.toLocaleString('fa-IR')} تومان` : '—'}</div>
      </div>
      <div>
        <div className="muted small">پایین‌ترین امروز</div>
        <div>{stats.low !== null ? `${stats.low.toLocaleString('fa-IR')} تومان` : '—'}</div>
      </div>
      <div>
        <div className="muted small">حجم معامله‌شده امروز</div>
        <div>{stats.total_volume_kg.toLocaleString('fa-IR')} کیلوگرم</div>
      </div>
      <div>
        <div className="muted small">تعداد معاملات امروز</div>
        <div>{stats.trade_count.toLocaleString('fa-IR')}</div>
      </div>
    </div>
  );
}
