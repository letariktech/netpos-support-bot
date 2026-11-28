-- Stage 2: onboarding assistant (also applied automatically at runtime by src/schema.ts)
CREATE TABLE IF NOT EXISTS etrade_cache (
  tin        TEXT PRIMARY KEY,
  data       TEXT NOT NULL,          -- cleaned eTrade JSON (no photos)
  fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
);
ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;   -- 1 = phone matched eTrade
ALTER TABLE tickets ADD COLUMN note TEXT;                           -- extra details shown in the ticket summary
