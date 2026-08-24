import React, { useEffect, useState } from 'react';
import { api } from '../api';

function formatPricePreview(rawDigits) {
  if (!rawDigits) return '';
  const full = `${rawDigits}000`;
  return Number(full).toLocaleString('fa-IR');
}

export default function OrderForm({ onCreated }) {
  const [side, setSide] = useState('buy');
  const [settlementMode, setSettlementMode] = useState('روز');
  const [transferType, setTransferType] = useState('with');
  const [priceDigits, setPriceDigits] = useState('');
  const [volumeKg, setVolumeKg] = useState('');
  const [mesghalToGram, setMesghalToGram] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.marketSettings().then((s) => setMesghalToGram(s.mesghal_to_gram)).catch(() => {});
  }, []);

  function handlePriceChange(e) {
    // Only digits - the trailing ,000 is appended automatically.
    setPriceDigits(e.target.value.replace(/\D/g, ''));
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.createOrder({
        side,
        settlement_mode: settlementMode,
        transfer_type: transferType,
        price_per_mesghal: Number(priceDigits) * 1000,
        total_volume: Number(volumeKg) * 1000, // kg -> grams
      });
      setPriceDigits('');
      setVolumeKg('');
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
        قیمت هر مثقال (طلای ۷۰۵) - فقط رقم اصلی را وارد کنید
        <input
          type="text"
          inputMode="numeric"
          placeholder="مثلاً 955"
          value={priceDigits}
          onChange={handlePriceChange}
          required
        />
        {priceDigits && <div className="field-hint">معادل: {formatPricePreview(priceDigits)} تومان</div>}
        {mesghalToGram && <div className="field-hint muted small">هر مثقال = {mesghalToGram} گرم</div>}
      </label>

      <label>
        حجم کل (کیلوگرم)
        <input
          type="number"
          min="0.001"
          step="0.001"
          value={volumeKg}
          onChange={(e) => setVolumeKg(e.target.value)}
          required
        />
      </label>

      <button type="submit" disabled={loading} className={side === 'buy' ? 'primary buy' : 'primary sell'}>
        {loading ? 'در حال ثبت...' : side === 'buy' ? 'ثبت سفارش خرید' : 'ثبت سفارش فروش'}
      </button>

      {error && <div className="error">{error}</div>}
    </form>
  );
}
