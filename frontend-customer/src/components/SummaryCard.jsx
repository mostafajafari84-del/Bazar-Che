import React from 'react';

function fmt(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toLocaleString('fa-IR');
}

function PnlValue({ value }) {
  if (value === null || value === undefined) return <span>—</span>;
  const cls = value > 0 ? 'positive' : value < 0 ? 'negative' : '';
  return <span className={cls}>{fmt(value)} تومان</span>;
}

export default function SummaryCard({ summary }) {
  if (!summary) return null;

  return (
    <div className="card summary-card">
      <h3>خلاصه معاملات (طلای ۷۰۵)</h3>
      <div className="summary-grid">
        <div>
          <div className="muted small">تعداد کل معاملات</div>
          <div>{summary.totalTrades} (خرید: {summary.buyCount} / فروش: {summary.sellCount})</div>
        </div>
        <div>
          <div className="muted small">جمع حجم خریداری‌شده</div>
          <div>{fmt(summary.buyQty)} گرم</div>
        </div>
        <div>
          <div className="muted small">جمع حجم فروخته‌شده</div>
          <div>{fmt(summary.sellQty)} گرم</div>
        </div>
        <div>
          <div className="muted small">میانگین قیمت خرید</div>
          <div>{fmt(summary.avgBuyPrice)} تومان</div>
        </div>
        <div>
          <div className="muted small">میانگین قیمت فروش</div>
          <div>{fmt(summary.avgSellPrice)} تومان</div>
        </div>
      </div>

      <div className="pnl-row">
        <div>
          <div className="muted small">سود / زیان تحقق‌یافته</div>
          <PnlValue value={summary.realizedPnl} />
        </div>
        <div>
          <div className="muted small">
            سود / زیان شناور {summary.positionSide && `(موقعیت باز ${summary.positionSide === 'buy' ? 'خرید' : 'فروش'}: ${fmt(summary.openQty)} گرم)`}
          </div>
          {summary.positionSide ? <PnlValue value={summary.unrealizedPnl} /> : <span className="muted">بدون موقعیت باز</span>}
        </div>
      </div>

      <div className="muted small">آخرین قیمت معامله بازار: {fmt(summary.lastMarketPrice)} تومان</div>
    </div>
  );
}
