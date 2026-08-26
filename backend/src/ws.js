const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const url = require('url');
const config = require('./config');
const { getOrderbook } = require('./services/orderbook');
const { computeSummary } = require('./services/summary');

// userId -> Set<WebSocket>
const clientsByUser = new Map();
// every connected socket (authenticated or not) - all receive public market data
const allSockets = new Set();

function addClient(userId, ws) {
  allSockets.add(ws);
  if (userId) {
    if (!clientsByUser.has(userId)) clientsByUser.set(userId, new Set());
    clientsByUser.get(userId).add(ws);
  }
}

function removeClient(userId, ws) {
  allSockets.delete(ws);
  if (userId && clientsByUser.has(userId)) {
    clientsByUser.get(userId).delete(ws);
    if (clientsByUser.get(userId).size === 0) clientsByUser.delete(userId);
  }
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function broadcastOrderbook() {
  const data = await getOrderbook();
  const payload = JSON.stringify({ type: 'orderbook', data });
  for (const ws of allSockets) {
    if (ws.readyState === ws.OPEN) ws.send(payload);
  }
}

function broadcastLastTrade(price, pricePerMesghal, createdAt) {
  const payload = JSON.stringify({
    type: 'trade',
    data: {
      price: Number(price),
      price_per_mesghal: Number(pricePerMesghal),
      created_at: createdAt || new Date().toISOString(),
    },
  });
  for (const ws of allSockets) {
    if (ws.readyState === ws.OPEN) ws.send(payload);
  }
}

/**
 * Recomputes and pushes a personalized summary (including unrealized P&L
 * against the latest market price) to every currently-connected customer.
 * Called after any trade in the market, since the last market price moved.
 */
async function pushSummaryToAllConnected() {
  for (const [userId, sockets] of clientsByUser.entries()) {
    if (sockets.size === 0) continue;
    try {
      const summary = await computeSummary(userId);
      const payload = JSON.stringify({ type: 'summary', data: summary });
      for (const ws of sockets) {
        if (ws.readyState === ws.OPEN) ws.send(payload);
      }
    } catch (err) {
      console.error(`Failed to push summary to user #${userId}:`, err.message);
    }
  }
}

function init(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    let userId = null;
    try {
      const { query } = url.parse(req.url, true);
      if (query.token) {
        const payload = jwt.verify(query.token, config.jwtSecret);
        if (payload.role === 'customer') userId = payload.sub;
      }
    } catch {
      // invalid/missing token -> connection stays anonymous (public data only)
    }

    addClient(userId, ws);

    try {
      const data = await getOrderbook();
      send(ws, { type: 'orderbook', data });
      if (userId) {
        const summary = await computeSummary(userId);
        send(ws, { type: 'summary', data: summary });
      }
    } catch (err) {
      console.error('WS initial payload error:', err.message);
    }

    ws.on('close', () => removeClient(userId, ws));
    ws.on('error', () => removeClient(userId, ws));
  });

  return wss;
}

module.exports = { init, broadcastOrderbook, broadcastLastTrade, pushSummaryToAllConnected };
