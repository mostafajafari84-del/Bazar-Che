const express = require('express');
const cors = require('cors');
const http = require('http');
const config = require('./config');
const { errorHandler } = require('./errors');
const { initBot } = require('./telegramBot');
const ws = require('./ws');

const authRoutes = require('./routes/auth');
const marketRoutes = require('./routes/market');
const orderRoutes = require('./routes/orders');
const meRoutes = require('./routes/me');
const adminRoutes = require('./routes/admin');

const app = express();

app.use(
  cors({
    origin: config.corsOrigins.length ? config.corsOrigins : true,
  })
);
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/auth', authRoutes);
app.use('/market', marketRoutes);
app.use('/orders', orderRoutes);
app.use('/me', meRoutes);
app.use('/admin', adminRoutes);

app.use(errorHandler);

const server = http.createServer(app);
ws.init(server);

initBot();

server.listen(config.port, () => {
  console.log(`Bazar-Che backend listening on port ${config.port} (${config.nodeEnv})`);
});
