CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  telegram_id   BIGINT UNIQUE NOT NULL,
  trade_code    VARCHAR(10) UNIQUE NOT NULL,
  is_reachable  BOOLEAN DEFAULT TRUE,
  is_banned     BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blocklist (
  blocker_id    INT REFERENCES users(id) NOT NULL,
  blocked_id    INT REFERENCES users(id) NOT NULL,
  created_at    TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- Personal address-book entries a user adds manually (e.g. by trade code, before
-- ever trading with that person). Kept separate from `blocklist`, which only
-- records block edges. The customer-facing "customer list" is the union of this
-- table, blocklist entries, and distinct counterparties from `trades`.
CREATE TABLE IF NOT EXISTS contacts (
  owner_id      INT REFERENCES users(id) NOT NULL,
  contact_id    INT REFERENCES users(id) NOT NULL,
  created_at    TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (owner_id, contact_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  owner_id        INT REFERENCES users(id) NOT NULL,
  side            VARCHAR(4)  NOT NULL CHECK (side IN ('buy','sell')),
  settlement_mode VARCHAR(10) NOT NULL CHECK (settlement_mode IN ('روز','فردا')),
  transfer_type   VARCHAR(10) NOT NULL CHECK (transfer_type IN ('with','without')),
  price           BIGINT NOT NULL CHECK (price > 0),
  total_volume    NUMERIC(10,2) NOT NULL CHECK (total_volume > 0),
  remaining       NUMERIC(10,2) NOT NULL CHECK (remaining >= 0),
  status          VARCHAR(10) DEFAULT 'open' CHECK (status IN ('open','filled','cancelled')),
  created_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trades (
  id              SERIAL PRIMARY KEY,
  order_id        INT REFERENCES orders(id) NOT NULL,
  buyer_id        INT REFERENCES users(id) NOT NULL,
  seller_id       INT REFERENCES users(id) NOT NULL,
  price           BIGINT NOT NULL,
  qty             NUMERIC(10,2) NOT NULL,
  settlement_mode VARCHAR(10) NOT NULL,
  transfer_type   VARCHAR(10) NOT NULL,
  created_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_open ON orders (side, settlement_mode, price) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_trades_buyer ON trades (buyer_id);
CREATE INDEX IF NOT EXISTS idx_trades_seller ON trades (seller_id);
