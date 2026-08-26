-- Corrects the mesghal_to_gram ratio seeded by 003. That migration used
-- 4.608, which is only the physical mesghal<->gram weight conversion. The
-- correct ratio must also account for the karat gap between how this
-- platform's price is quoted (per mesghal of 705-karat gold, the Iranian
-- market convention) and gram prices, which the market quotes at 750-karat
-- (18k). The right constant is 4.331708, not 4.608.
--
-- This does NOT touch orders.price / trades.price (the per-gram values the
-- matching engine and PnL math actually use) - those stay exactly as
-- recorded, so past trades' realized/unrealized P&L is unaffected. It only
-- corrects the setting itself (so all new orders price correctly) and
-- re-derives the display-only price_per_mesghal column from the
-- unchanged, authoritative per-gram price.

INSERT INTO platform_settings (key, value, updated_at)
VALUES ('mesghal_to_gram', '4.331708', NOW())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

UPDATE orders SET price_per_mesghal = ROUND(price * 4.331708);
UPDATE trades SET price_per_mesghal = ROUND(price * 4.331708);
