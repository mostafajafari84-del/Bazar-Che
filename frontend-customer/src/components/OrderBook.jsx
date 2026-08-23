import React, { useState } from 'react';
import { api } from '../api';

const MAX_QUICK_BUTTONS = 10;

function QuickTakeButtons({ order, onTake, busyOrderId, disabled }) {
  const remaining = order.remaining;
  const wholeUnits = Math.min(Math.floor(remaining), MAX_QUICK_BUTTONS);
  const buttons = [];
  for (let n = 1; n <= wholeUnits; n++) buttons.push(n);
  if (!buttons.length || buttons[buttons.length - 1] < remaining) {
    buttons.push(Number(remaining.toFixed(2))); // "take all remaining" as the final option
  }

  const busy = busyOrderId === order.id;

  return (
    <div className="qty-buttons">
      {buttons.map((n) => (
        <button key={n} disabled={busy || disabled} onClick={() => onTake(order.id, n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

function OrderRow({ order, onTake, busyOrderId, disabled }) {
  return (
    <div className="order-row">
      <div className="order-row-info">
        <div className="order-row-top">
          <span className="price">{order.price.toLocaleString('fa-IR')}</span>
          <span className="paddle-code" title="کد معاملاتی صاحب سفارش">
            کد {order.trade_code}
          </span>
        </div>
        <span className="muted">{order.transfer_type === 'with' ? 'با حواله' : 'بی‌حواله'}</span>
        <span className="muted">باقی‌مانده: {order.remaining} گرم</span>
      </div>
      <QuickTakeButtons order={order} onTake={onTake} busyOrderId={busyOrderId} disabled={disabled} />
    </div>
  );
}

export default function OrderBook({ book, onTaken, canTrade }) {
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [message, setMessage] = useState('');

  async function handleTake(orderId, qty) {
    setMessage('');
    setBusyOrderId(orderId);
    try {
      const result = await api.takeOrder(orderId, qty);
      setMessage(
        `معامله انجام شد: ${result.qty} گرم با قیمت ${result.price.toLocaleString('fa-IR')} با ${result.counterparty_identity}`
      );
      onTaken?.();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusyOrderId(null);
    }
  }

  const modes = Object.keys(book);

  if (!modes.length) {
    return <p className="muted">در حال حاضر سفارشی در بازار ثبت نشده است.</p>;
  }

  return (
    <div className="orderbook">
      {message && <div className="toast">{message}</div>}
      {modes.map((mode) => (
        <div key={mode} className="orderbook-group">
          <h3>تسویه: {mode}</h3>
          <div className="orderbook-columns">
            <div className="orderbook-column">
              <h4 className="buy">خرید</h4>
              {book[mode].buy.length ? (
                book[mode].buy.map((o) => (
                  <OrderRow key={o.id} order={o} onTake={handleTake} busyOrderId={busyOrderId} disabled={!canTrade} />
                ))
              ) : (
                <p className="muted small">سفارشی نیست</p>
              )}
            </div>
            <div className="orderbook-column">
              <h4 className="sell">فروش</h4>
              {book[mode].sell.length ? (
                book[mode].sell.map((o) => (
                  <OrderRow key={o.id} order={o} onTake={handleTake} busyOrderId={busyOrderId} disabled={!canTrade} />
                ))
              ) : (
                <p className="muted small">سفارشی نیست</p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
