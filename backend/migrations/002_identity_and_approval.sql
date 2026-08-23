-- Membership approval (guarantor OR admin), display identity, and default
-- (nekool) tracking. See README for the full business rules.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS telegram_username VARCHAR(64),
  ADD COLUMN IF NOT EXISTS first_name        VARCHAR(128),
  ADD COLUMN IF NOT EXISTS display_name      VARCHAR(64),
  ADD COLUMN IF NOT EXISTS status            VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','active','rejected')),
  ADD COLUMN IF NOT EXISTS referred_by       INT REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS approved_by       VARCHAR(10) CHECK (approved_by IN ('referral','admin')),
  ADD COLUMN IF NOT EXISTS approved_at       TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);

ALTER TABLE trades
  ADD COLUMN IF NOT EXISTS is_defaulted  BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS defaulted_by  INT REFERENCES users(id);
