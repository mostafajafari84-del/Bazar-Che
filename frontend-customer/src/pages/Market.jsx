import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { connectWs } from '../ws';
import OrderForm from '../components/OrderForm.jsx';
import OrderBook from '../components/OrderBook.jsx';

export default function Market() {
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
      <OrderForm onCreated={refresh} />
      <h3>دفتر سفارشات (ناشناس)</h3>
      {error && <div className="error">{error}</div>}
      <OrderBook book={book} onTaken={refresh} />
    </div>
  );
}
