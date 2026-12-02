-- Known issues (applied automatically by src/schema.ts; kept here for reference)
CREATE TABLE IF NOT EXISTS known_issues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'OTHER',
  queue TEXT,
  title_am TEXT NOT NULL DEFAULT '',
  title_en TEXT NOT NULL DEFAULT '',
  body_am TEXT NOT NULL DEFAULT '',
  body_en TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft', -- draft | open | fixed
  fix_am TEXT,
  fix_en TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT,
  fixed_at TEXT,
  fixed_by INTEGER
);
CREATE TABLE IF NOT EXISTS known_issue_subs (
  issue_id INTEGER NOT NULL,
  merchant_id INTEGER NOT NULL,
  ticket_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  notified_at TEXT,
  PRIMARY KEY (issue_id, merchant_id)
);
