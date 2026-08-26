-- Settings for the min/max order size guardrail, the admin emergency
-- market-pause switch, and the customer-facing price chart/daily ticker
-- (which need no new columns - they're computed from the existing
-- `trades` table).

INSERT INTO platform_settings (key, value) VALUES
  -- Chosen as reasonable defaults for a gold OTC platform: 0.5kg is a
  -- meaningful minimum lot (not a spam-sized sliver), 50kg is generous
  -- enough for legitimate large trades while still catching an obvious
  -- fat-finger (e.g. typing 1000 instead of 1). Both are admin-adjustable.
  ('min_order_kg', '0.5'),
  ('max_order_kg', '50'),
  ('market_paused', 'false')
ON CONFLICT (key) DO NOTHING;
