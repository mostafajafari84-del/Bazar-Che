import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { connectWs } from '../ws';
import OrderForm from '../components/OrderForm.jsx';
import OrderBook from '../components/OrderBook.jsx';
import PriceChart from '../components/PriceChart.jsx';
import DailyTicker from '../components/DailyTicker.jsx';

const MAX_CHART_POINTS = 30;

export default function Market({ canTrade }) {
  const [book, setBook] = useState({});
  const [error, setError] = useState('');
  const [marketPaused, setMarketPaused] = useState(false);
  const [recentTrades, setRecentTrades] = useState([]);
  const [dailyStats, setDailyStats] = useState(null);

  async function refresh() {
    try {
      setBook(await api.orderbook());
    } catch (err) {
      setError(err.message);
    }
  }

  async function refreshDailyStats() {
    api.dailyStats().then(setDailyStats).catch(() => {});
  }

  useEffect(() => {
    refresh();
    api.marketSettings().then((s) => setMarketPaused(s.market_paused)).catch(() => {});
    api.recentTrades().then(setRecentTrades).catch(() => {});
    refreshDailyStats();

    const disconnect = connectWs((msg) => {
      if (msg.type === 'orderbook') setBook(msg.data);
      if (msg.type === 'trade') {
        setRecentTrades((prev) => [...prev, msg.data].slice(-MAX_CHART_POINTS));
        refreshDailyStats();
      }
    });
    return disconnect;
  }, []);

  const tradingEnabled = canTrade && !marketPaused;

  return (
    <div className="page">
      {marketPaused && (
        <div className="card banner-inline negative">بازار موقتاً توسط ادمین متوقف شده است — ثبت و برداشتن سفارش غیرفعال است.</div>
      )}

      <DailyTicker stats={dailyStats} />
      <PriceChart trades={recentTrades} />

      {tradingEnabled ? (
        <OrderForm onCreated={refresh} />
      ) : (
        !marketPaused && <div className="card muted">برای ثبت سفارش، ابتدا باید حساب شما توسط ضامن یا ادمین تایید شود.</div>
      )}
      <h3>دفتر سفارشات</h3>
      {error && <div className="error">{error}</div>}
      <OrderBook book={book} onTaken={refresh} canTrade={tradingEnabled} />
    </div>
  );
}
