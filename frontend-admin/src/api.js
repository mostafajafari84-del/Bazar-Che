const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function getToken() {
  return localStorage.getItem('bazarche_admin_token');
}

export function setToken(token) {
  localStorage.setItem('bazarche_admin_token', token);
}

export function clearToken() {
  localStorage.removeItem('bazarche_admin_token');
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
  login: (username, password) =>
    request('/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  users: () => request('/admin/users'),
  banUser: (id) => request(`/admin/users/${id}/ban`, { method: 'POST' }),
  unbanUser: (id) => request(`/admin/users/${id}/unban`, { method: 'POST' }),
  approveUser: (id) => request(`/admin/users/${id}/approve`, { method: 'POST' }),
  rejectUser: (id) => request(`/admin/users/${id}/reject`, { method: 'POST' }),
  orders: () => request('/admin/orders'),
  cancelOrder: (id) => request(`/admin/orders/${id}/cancel`, { method: 'POST' }),
  trades: () => request('/admin/trades'),
  markDefault: (id, party) => request(`/admin/trades/${id}/default`, { method: 'POST', body: JSON.stringify({ party }) }),

  settings: () => request('/admin/settings'),
  updateSettings: (values) => request('/admin/settings', { method: 'PUT', body: JSON.stringify(values) }),
  walletCredit: (userId, body) =>
    request(`/admin/users/${userId}/wallet-credit`, { method: 'POST', body: JSON.stringify(body) }),
  walletTransactions: (userId) => request(`/admin/users/${userId}/wallet-transactions`),
};

// Not a JSON request - fetches the CSV file directly (with the auth header
// the browser can't attach to a plain <a href>) and hands back a Blob for
// the caller to trigger a download from.
export async function exportTradesCsv({ from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();

  const res = await fetch(`${API_URL}/admin/trades/export${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error(`خطای سرور (${res.status})`);
  return res.blob();
}

export { getToken };
