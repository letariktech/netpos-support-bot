-- Stage 3: quick fixes (also applied automatically at runtime by src/schema.ts)
CREATE TABLE IF NOT EXISTS faq_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  article    TEXT NOT NULL,          -- article id, or topic:<id> for "not listed"
  tg_id      INTEGER,
  outcome    TEXT NOT NULL,          -- opened | solved | not_solved | not_listed
  step       INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_faq_events ON faq_events (article, created_at);
