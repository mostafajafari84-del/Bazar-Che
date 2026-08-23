import React, { useEffect, useState } from 'react';
import { api, setToken, setCachedTradeCode, getCachedTradeCode, getToken } from './api';
import Market from './pages/Market.jsx';
import Account from './pages/Account.jsx';

function DevLogin({ onLoggedIn }) {
  const [telegramId, setTelegramId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token, trade_code } = await api.authDev(telegramId);
      setToken(token);
      setCachedTradeCode(trade_code);
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="screen center">
      <form className="card" onSubmit={submit}>
        <h2>ورود توسعه (خارج از تلگرام)</h2>
        <p className="muted">این فرم فقط برای تست لوکال است. در تلگرام واقعی ورود خودکار انجام می‌شود.</p>
        <input
          type="number"
          placeholder="Telegram ID آزمایشی، مثلاً 111"
          value={telegramId}
          onChange={(e) => setTelegramId(e.target.value)}
          required
        />
        <button type="submit" disabled={loading}>
          {loading ? 'در حال ورود...' : 'ورود'}
        </button>
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('market');

  useEffect(() => {
    async function bootstrap() {
      const tg = window.Telegram?.WebApp;
      if (tg) {
        tg.ready();
        tg.expand();
      }
      const initData = tg?.initData;

      if (getToken()) {
        setReady(true);
        return;
      }

      if (initData) {
        try {
          const { token, trade_code } = await api.authTelegram(initData);
          setToken(token);
          setCachedTradeCode(trade_code);
          setAuthed(true);
        } catch (err) {
          setAuthError(err.message);
        }
      }
      setReady(true);
    }
    bootstrap();
  }, []);

  if (!ready) {
    return (
      <div className="screen center">
        <p>در حال بارگذاری...</p>
      </div>
    );
  }

  if (!authed) {
    if (authError) {
      return (
        <div className="screen center">
          <div className="card">
            <h2>خطا در ورود</h2>
            <p className="error">{authError}</p>
          </div>
        </div>
      );
    }
    return <DevLogin onLoggedIn={() => setAuthed(true)} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>بورس خصوصی</div>
        <div className="trade-code-chip">کد شما: {getCachedTradeCode() || '---'}</div>
      </header>

      <main className="content">
        {tab === 'market' ? <Market /> : <Account />}
      </main>

      <nav className="tabbar">
        <button className={tab === 'market' ? 'active' : ''} onClick={() => setTab('market')}>
          بازار
        </button>
        <button className={tab === 'account' ? 'active' : ''} onClick={() => setTab('account')}>
          حساب من
        </button>
      </nav>
    </div>
  );
}
