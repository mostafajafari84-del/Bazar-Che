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
        <p className="muted">
          این فرم فقط برای تست لوکال است و کاربر را مستقیماً فعال می‌سازد (بدون فرایند ضامن/ادمین). در تلگرام واقعی
          ثبت‌نام از طریق گفتگو با بات انجام می‌شود.
        </p>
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

function StatusBanner({ status }) {
  if (status === 'active') return null;
  if (status === 'pending') {
    return (
      <div className="banner pending">
        حساب شما هنوز فعال نشده است — منتظر تایید ضامن یا ادمین بمانید. برای معرفی یا تغییر ضامن، به بات تلگرام
        برگردید و دستور /start را دوباره بزنید.
      </div>
    );
  }
  if (status === 'rejected') {
    return <div className="banner rejected">درخواست عضویت شما رد شده است. برای اطلاعات بیشتر با ادمین تماس بگیرید.</div>;
  }
  return null;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('market');
  const [me, setMe] = useState(null);

  async function refreshMe() {
    try {
      setMe(await api.me());
    } catch {
      // ignore transient errors; keep last known state
    }
  }

  useEffect(() => {
    async function bootstrap() {
      const tg = window.Telegram?.WebApp;
      if (tg) {
        tg.ready();
        tg.expand();
      }
      const initData = tg?.initData;

      if (getToken()) {
        setAuthed(true);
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

  useEffect(() => {
    if (!authed) return;
    refreshMe();
    // Poll while pending so the banner clears itself once a guarantor/admin
    // approves, without requiring the user to reopen the app.
    const interval = setInterval(() => {
      if (me?.status !== 'active') refreshMe();
    }, 15000);
    return () => clearInterval(interval);
  }, [authed, me?.status]);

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

  const canTrade = me?.status === 'active';

  return (
    <div className="app">
      <header className="topbar">
        <div>بورس خصوصی</div>
        <div className="trade-code-chip">کد شما: {getCachedTradeCode() || '---'}</div>
      </header>

      {me && <StatusBanner status={me.status} />}

      <main className="content">
        {tab === 'market' ? <Market canTrade={canTrade} /> : <Account />}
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
