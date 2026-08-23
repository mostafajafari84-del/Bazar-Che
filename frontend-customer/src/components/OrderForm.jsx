import React, { useState } from 'react';
import { api } from '../api';

export default function OrderForm({ onCreated }) {
  const [side, setSide] = useState('buy');
  const [settlementMode, setSettlementMode] = useState('روز');
  const [transferType, setTransferType] = useState('with');
  const [price, setPrice] = useState('');
  const [volume, setVolume] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.createOrder({
        side,
        settlement_mode: settlementMode,
        transfer_type: transferType,
        price: Number(price),
        total_volume: Number(volume),
      });
      setPrice('');
      setVolume('');
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card order-form" onSubmit={submit}>
      <h3>ثبت سفارش جدید</h3>

      <div className="segmented">
        <button type="button" className={side === 'buy' ? 'active buy' : ''} onClick={() => setSide('buy')}>
          خرید
        </button>
        <button type="button" className={side === 'sell' ? 'active sell' : ''} onClick={() => setSide('sell')}>
          فروش
        </button>
      </div>

      <label>
        حالت تسویه
        <select value={settlementMode} onChange={(e) => setSettlementMode(e.target.value)}>
          <option value="روز">روز</option>
          <option value="فردا">فردا</option>
        </select>
      </label>

      <label>
        نوع انتقال
        <select value={transferType} onChange={(e) => setTransferType(e.target.value)}>
          <option value="with">با حواله</option>
          <option value="without">بی‌حواله</option>
        </select>
      </label>

      <label>
        قیمت (تومان به‌ازای هر گرم)
        <input type="number" min="1" step="1" value={price} onChange={(e) => setPrice(e.target.value)} required />
      </label>

      <label>
        حجم کل (گرم)
        <input type="number" min="0.01" step="0.01" value={volume} onChange={(e) => setVolume(e.target.value)} required />
      </label>

      <button type="submit" disabled={loading} className={side === 'buy' ? 'primary buy' : 'primary sell'}>
        {loading ? 'در حال ثبت...' : side === 'buy' ? 'ثبت سفارش خرید' : 'ثبت سفارش فروش'}
      </button>

      {error && <div className="error">{error}</div>}
    </form>
  );
}
