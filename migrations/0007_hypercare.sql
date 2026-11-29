-- Stage 4: hypercare after go-live (also applied automatically at runtime by src/schema.ts)
CREATE TABLE IF NOT EXISTS hypercare (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  merchant_id     INTEGER NOT NULL,
  branch          TEXT,
  tin             TEXT,
  ticket_id       INTEGER,               -- ticket where /golive was used
  started_by      INTEGER,
  golive_at       TEXT NOT NULL DEFAULT (datetime('now')),
  status          TEXT NOT NULL DEFAULT 'active',   -- active | done | cancelled
  checkins        TEXT NOT NULL DEFAULT '',         -- check-in days already sent, e.g. "1,3"
  last_problem_at TEXT,
  problems        INTEGER NOT NULL DEFAULT 0,
  ended_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_hypercare ON hypercare (status, merchant_id);
CREATE TABLE IF NOT EXISTS hypercare_checkins (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  hypercare_id INTEGER NOT NULL,
  day          INTEGER NOT NULL,
  answer       TEXT NOT NULL,               -- ok | q | bad
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
