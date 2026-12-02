-- mposmaster monitor (applied automatically by src/schema.ts; kept here for reference)
CREATE TABLE IF NOT EXISTS uptime_checks ( id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ok INTEGER NOT NULL, code INTEGER, ms INTEGER, error TEXT );
CREATE INDEX IF NOT EXISTS idx_uptime_at ON uptime_checks (at);
