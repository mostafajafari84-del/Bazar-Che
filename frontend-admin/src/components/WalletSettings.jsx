import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function WalletSettings() {
  const [address, setAddress] = useState('');
  const [network, setNetwork] = useState('');
  const [mesghalToGram, setMesghalToGram] = useState('');
  const [minOrderKg, setMinOrderKg] = useState('');
  const [maxOrderKg, setMaxOrderKg] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    try {
      const s = await api.settings();
      setAddress(s.usdt_wallet_address);
      setNetwork(s.usdt_wallet_network);
      setMesghalToGram(s.mesghal_to_gram);
      setMinOrderKg(s.min_order_kg);
      setMaxOrderKg(s.max_order_kg);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    setLoading(true);
    try {
      await api.updateSettings({
        usdt_wallet_address: address,
        usdt_wallet_network: network,
        mesghal_to_gram: mesghalToGram,
        min_order_kg: minOrderKg,
        max_order_kg: maxOrderKg,
      });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h3>تنظیمات پلتفرم</h3>

      <label>
        آدرس کیف‌پول تتر (نمایش داده‌شده به مشتری‌ها برای واریز)
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="آدرس کیف‌پول" />
      </label>

      <label>
        شبکه
        <input value={network} onChange={(e) => setNetwork(e.target.value)} placeholder="مثلاً TRC20" />
      </label>

      <label>
        ضریب تبدیل مثقال به گرم (برای قیمت‌گذاری سفارش‌ها بر اساس مثقال طلای ۷۰۵ عیار)
        <input
          type="number"
          step="0.0001"
          min="0"
          value={mesghalToGram}
          onChange={(e) => setMesghalToGram(e.target.value)}
        />
      </label>

      <label>
        حداقل حجم مجاز سفارش (کیلوگرم)
        <input type="number" step="0.001" min="0" value={minOrderKg} onChange={(e) => setMinOrderKg(e.target.value)} />
      </label>

      <label>
        حداکثر حجم مجاز سفارش (کیلوگرم)
        <input type="number" step="0.001" min="0" value={maxOrderKg} onChange={(e) => setMaxOrderKg(e.target.value)} />
      </label>

      <button type="submit" disabled={loading}>
        {loading ? 'در حال ذخیره...' : 'ذخیره'}
      </button>
      {saved && <span className="positive" style={{ marginInlineStart: 10 }}>ذخیره شد</span>}
      {error && <div className="error">{error}</div>}
    </form>
  );
}
