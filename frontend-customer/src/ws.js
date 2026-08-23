import { getToken } from './api';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:4000/ws';

/**
 * Opens the live market WebSocket and dispatches incoming messages to
 * `onMessage({ type, data })`. Auto-reconnects with a fixed backoff if the
 * connection drops. Returns a cleanup function.
 */
export function connectWs(onMessage) {
  let ws = null;
  let closedByUser = false;
  let reconnectTimer = null;

  function connect() {
    const token = getToken();
    const url = token ? `${WS_URL}?token=${encodeURIComponent(token)}` : WS_URL;
    ws = new WebSocket(url);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        onMessage(msg);
      } catch (err) {
        console.error('WS parse error', err);
      }
    };

    ws.onclose = () => {
      if (!closedByUser) {
        reconnectTimer = setTimeout(connect, 2000);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  connect();

  return () => {
    closedByUser = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (ws) ws.close();
  };
}
