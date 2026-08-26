import React from 'react';

const WIDTH = 320;
const HEIGHT = 90;
const PADDING = 6;

// Hand-rolled inline-SVG line chart - deliberately no charting library for
// something this small (last ~30 market trades, one line).
export default function PriceChart({ trades }) {
  if (!trades.length) {
    return (
      <div className="card">
        <h3>روند قیمت</h3>
        <p className="muted small">هنوز معامله‌ای برای رسم نمودار ثبت نشده است.</p>
      </div>
    );
  }

  const prices = trades.map((t) => t.price_per_mesghal);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;

  const points = trades.map((t, i) => {
    const x = trades.length === 1 ? WIDTH / 2 : PADDING + (i / (trades.length - 1)) * (WIDTH - 2 * PADDING);
    const y = HEIGHT - PADDING - ((t.price_per_mesghal - min) / range) * (HEIGHT - 2 * PADDING);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const last = trades[trades.length - 1];
  const first = trades[0];
  const trendUp = last.price_per_mesghal >= first.price_per_mesghal;

  return (
    <div className="card price-chart-card">
      <div className="price-chart-header">
        <h3>روند قیمت (آخرین {trades.length} معامله)</h3>
        <span className={trendUp ? 'positive' : 'negative'}>{last.price_per_mesghal.toLocaleString('fa-IR')} تومان</span>
      </div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="price-chart-svg" preserveAspectRatio="none">
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke={trendUp ? '#3fbf6f' : '#e05a4a'}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <div className="price-chart-range muted small">
        <span>کمترین: {min.toLocaleString('fa-IR')}</span>
        <span>بیشترین: {max.toLocaleString('fa-IR')}</span>
      </div>
    </div>
  );
}
