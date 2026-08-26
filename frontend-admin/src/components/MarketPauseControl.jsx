import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function MarketPauseControl() {
  const [paused, setPaused] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function refresh() {
    try {
      const s = await api.settings();
      setPaused(s.market_paused === 'true');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function toggle() {
    setError('');
    setLoading(true);
    try {
      await api.updateSettings({ market_paused: String(!paused) });
      setPaused(!paused);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (paused === null) return null;

  return (
    <div className={`card market-pause-card ${paused ? 'paused' : ''}`}>
      <div>
        <h3>توقف اضطراری بازار</h3>
        <p className="muted small">
          با فعال‌کردن این گزینه، ثبت سفارش جدید و برداشتن سفارش‌های موجود برای همه‌ی مشتری‌ها غیرفعال می‌شود (مثلاً
          برای نوسان شدید قیمت یا یک دیسپیوت جدی). دفتر سفارشات همچنان قابل مشاهده می‌ماند؛ لغو سفارش شخصی هم مسدود
          نمی‌شود.
        </p>
        <div className={paused ? 'negative' : 'positive'} style={{ fontWeight: 'bold' }}>
          وضعیت فعلی: {paused ? 'بازار متوقف است' : 'بازار فعال است'}
        </div>
      </div>
      <button className={paused ? 'unblock' : 'block'} onClick={toggle} disabled={loading}>
        {loading ? '...' : paused ? 'فعال‌سازی مجدد بازار' : 'توقف موقت بازار'}
      </button>
      {error && <div className="error">{error}</div>}
    </div>
  );
}
