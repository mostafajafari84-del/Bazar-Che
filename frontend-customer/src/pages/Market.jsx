import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { connectWs } from '../ws';
import OrderForm from '../components/OrderForm.jsx';
import OrderBook from '../components/OrderBook.jsx';

export default function Market({ canTrade }) {
  const [book, setBook] = useState({});
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setBook(await api.orderbook());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
    const disconnect = connectWs((msg) => {
      if (msg.type === 'orderbook') setBook(msg.data);
    });
    return disconnect;
  }, []);

  return (
    <div className="page">
      {canTrade ? (
        <OrderForm onCreated={refresh} />
      ) : (
        <div className="card muted">برای ثبت سفارش، ابتدا باید حساب شما توسط ضامن یا ادمین تایید شود.</div>
      )}
      <h3>دفتر سفارشات</h3>
      {error && <div className="error">{error}</div>}
      <OrderBook book={book} onTaken={refresh} canTrade={canTrade} />
    </div>
  );
}
