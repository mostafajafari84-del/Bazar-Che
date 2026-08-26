import React, { useEffect, useState } from 'react';
import { api, clearToken } from '../api';
import PendingUsers from '../components/PendingUsers.jsx';
import UsersTable from '../components/UsersTable.jsx';
import OrdersTable from '../components/OrdersTable.jsx';
import TradesTable from '../components/TradesTable.jsx';
import WalletSettings from '../components/WalletSettings.jsx';
import WalletCreditPanel from '../components/WalletCreditPanel.jsx';
import MarketPauseControl from '../components/MarketPauseControl.jsx';

const POLL_MS = 5000;

export default function Dashboard({ onLogout }) {
  const [tab, setTab] = useState('pending');
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [trades, setTrades] = useState([]);
  const [error, setError] = useState('');
  const [creditTarget, setCreditTarget] = useState(null);

  async function refresh() {
    try {
      const [u, o, t] = await Promise.all([api.users(), api.orders(), api.trades()]);
      setUsers(u);
      setOrders(o);
      setTrades(t);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_MS);
    return () => clearInterval(interval);
  }, []);

  function logout() {
    clearToken();
    onLogout();
  }

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  return (
    <div className="dashboard">
      <header className="topbar">
        <div>پنل ادمین - بورس خصوصی</div>
        <button onClick={logout}>خروج</button>
      </header>

      <nav className="tabs">
        <button className={tab === 'pending' ? 'active' : ''} onClick={() => setTab('pending')}>
          در انتظار تایید{pendingCount > 0 ? ` (${pendingCount})` : ''}
        </button>
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>
          سفارش‌ها
        </button>
        <button className={tab === 'trades' ? 'active' : ''} onClick={() => setTab('trades')}>
          معاملات
        </button>
        <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>
          کاربران
        </button>
        <button className={tab === 'market' ? 'active' : ''} onClick={() => setTab('market')}>
          کنترل بازار
        </button>
        <button className={tab === 'wallet' ? 'active' : ''} onClick={() => setTab('wallet')}>
          کیف‌پول
        </button>
      </nav>

      <main className="content">
        {error && <div className="error">{error}</div>}
        {tab === 'pending' && <PendingUsers users={users} onChanged={refresh} />}
        {tab === 'orders' && <OrdersTable orders={orders} onChanged={refresh} />}
        {tab === 'trades' && <TradesTable trades={trades} onChanged={refresh} />}
        {tab === 'users' && <UsersTable users={users} onChanged={refresh} onCredit={setCreditTarget} />}
        {tab === 'market' && <MarketPauseControl />}
        {tab === 'wallet' && <WalletSettings />}
      </main>

      {creditTarget && (
        <WalletCreditPanel user={creditTarget} onClose={() => setCreditTarget(null)} onChanged={refresh} />
      )}
    </div>
  );
}
