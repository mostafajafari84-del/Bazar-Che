import React, { useState } from 'react';
import { api, setToken } from '../api';

export default function Login({ onLoggedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token } = await api.login(username, password);
      setToken(token);
      onLoggedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="screen">
      <form className="card login-card" onSubmit={submit}>
        <h2>ورود ادمین</h2>
        <label>
          نام کاربری
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label>
          رمز عبور
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'در حال ورود...' : 'ورود'}
        </button>
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  );
}
