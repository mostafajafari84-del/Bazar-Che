-- Wallet/credit ledger (manually verified by admin - no on-chain monitoring
-- in this version) and mesghal-based order pricing. See README for the
-- pricing formula and why `created_by_admin` is a username, not a FK.

CREATE TABLE IF NOT EXISTS platform_settings (
  key         VARCHAR(50) PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TIMESTAMP DEFAULT NOW()
);

INSERT INTO platform_settings (key, value) VALUES
  ('usdt_wallet_address', ''),
  ('usdt_wallet_network', 'TRC20'),
  -- Physical weight conversion only (1 مثقال = 4.608 گرم). No purity/karat
  -- factor is needed on top of this: the platform only ever trades طلای
  -- ۷۰۵ عیار, and the price customers enter is explicitly "per mesghal of
  -- that same 705 gold" - so gram and mesghal here refer to the same
  -- commodity, just two units of weight for it.
  ('mesghal_to_gram', '4.608')
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id                       SERIAL PRIMARY KEY,
  user_id                  INT REFERENCES users(id) NOT NULL,
  type                     VARCHAR(10) NOT NULL CHECK (type IN ('credit','debit')),
  source                   VARCHAR(20) NOT NULL CHECK (source IN ('usdt_deposit','physical_gold','admin_adjustment')),
  amount                   BIGINT NOT NULL CHECK (amount > 0), -- تومان; always positive, direction comes from `type`
  note                     TEXT,
  -- Admin auth in this app is a single env-configured credential (no admin
  -- rows in `users`), so this records the admin's login username as text
  -- rather than a users(id) foreign key.
  created_by_admin_username VARCHAR(64) NOT NULL,
  created_at               TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions (user_id);

ALTER TABLE users ADD COLUMN IF NOT EXISTS balance_cache BIGINT NOT NULL DEFAULT 0;

-- Exact per-mesghal price the customer typed, kept alongside the existing
-- per-gram `price`/`trades.price` (used unchanged by the matching engine
-- and PnL math) so the UI can redisplay it without rounding drift.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS price_per_mesghal BIGINT;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS price_per_mesghal BIGINT;

-- Backfill any orders/trades that existed before this migration (created
-- under the old per-gram-only pricing) so the UI never has to handle a
-- null price_per_mesghal on old rows.
UPDATE orders SET price_per_mesghal = ROUND(price * 4.608) WHERE price_per_mesghal IS NULL;
UPDATE trades SET price_per_mesghal = ROUND(price * 4.608) WHERE price_per_mesghal IS NULL;

ALTER TABLE orders ALTER COLUMN price_per_mesghal SET NOT NULL;
ALTER TABLE trades ALTER COLUMN price_per_mesghal SET NOT NULL;
