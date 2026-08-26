const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function getToken() {
  return localStorage.getItem('bazarche_token');
}

export function setToken(token) {
  localStorage.setItem('bazarche_token', token);
}

export function clearToken() {
  localStorage.removeItem('bazarche_token');
}

export function getCachedTradeCode() {
  return localStorage.getItem('bazarche_trade_code');
}

export function setCachedTradeCode(code) {
  localStorage.setItem('bazarche_trade_code', code);
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  let body = null;
  try {
    body = await res.json();
  } catch {
    // no body
  }

  if (!res.ok) {
    throw new Error(body?.error || `خطای سرور (${res.status})`);
  }
  return body;
}

export const api = {
  authTelegram: (initData) => request('/auth/telegram', { method: 'POST', body: JSON.stringify({ initData }) }),
  authDev: (telegram_id) => request('/auth/dev', { method: 'POST', body: JSON.stringify({ telegram_id }) }),

  me: () => request('/me'),
  summary: () => request('/me/summary'),
  trades: () => request('/me/trades'),
  customers: () => request('/me/customers'),
  addCustomer: (trade_code) => request('/me/customers', { method: 'POST', body: JSON.stringify({ trade_code }) }),
  blockCustomer: (code) => request(`/me/customers/${code}/block`, { method: 'POST' }),
  unblockCustomer: (code) => request(`/me/customers/${code}/unblock`, { method: 'POST' }),

  orderbook: () => request('/market/orderbook'),
  marketSettings: () => request('/market/settings'),
  recentTrades: () => request('/market/recent-trades'),
  dailyStats: () => request('/market/daily-stats'),
  createOrder: (order) => request('/orders', { method: 'POST', body: JSON.stringify(order) }),
  takeOrder: (id, qty) => request(`/orders/${id}/take`, { method: 'POST', body: JSON.stringify({ qty }) }),
  cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: 'POST' }),

  wallet: () => request('/me/wallet'),
};

export { API_URL, getToken };
