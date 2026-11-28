-- NetPOS Support Bot — initial schema

CREATE TABLE IF NOT EXISTS users (
  tg_id       INTEGER PRIMARY KEY,
  lang        TEXT NOT NULL DEFAULT 'am',          -- 'am' | 'en'
  kind        TEXT,                                 -- 'merchant' | 'lead' | 'shopper'
  first_name  TEXT,
  username    TEXT,
  phone       TEXT,
  tin         TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS branches (
  tg_id   INTEGER NOT NULL,
  name    TEXT NOT NULL,
  PRIMARY KEY (tg_id, name)
);

CREATE TABLE IF NOT EXISTS staff (
  tg_id       INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  username    TEXT,
  role        TEXT NOT NULL,       -- ADMIN | LEAD | L1 | L2_EIMS | L2_ONBOARD | L2_HW | L3 | SALES
  status      TEXT NOT NULL DEFAULT 'pending',  -- pending | active | removed
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  merchant_id       INTEGER NOT NULL,
  kind              TEXT NOT NULL DEFAULT 'support',   -- support | lead
  tin               TEXT,
  branch            TEXT,
  category          TEXT NOT NULL,
  priority          TEXT NOT NULL DEFAULT 'P3',        -- P1 | P2 | P3
  status            TEXT NOT NULL DEFAULT 'new',       -- new | taken | waiting | resolved | closed
  queue             TEXT NOT NULL DEFAULT 'L1',        -- role that should handle it
  assignee_id       INTEGER,
  topic_id          INTEGER,
  summary_msg_id    INTEGER,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  first_response_at TEXT,
  waiting_since     TEXT,
  closed_at         TEXT,
  sla_alert_level   INTEGER NOT NULL DEFAULT 0,        -- 0 none, 1 lead alerted, 2 admin alerted
  rating            INTEGER
);
-- ticket numbers start at NP-1001
INSERT INTO sqlite_sequence (name, seq) SELECT 'tickets', 1000
  WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'tickets');

CREATE INDEX IF NOT EXISTS idx_tickets_merchant ON tickets (merchant_id, status);
CREATE INDEX IF NOT EXISTS idx_tickets_topic ON tickets (topic_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status);

CREATE TABLE IF NOT EXISTS ticket_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id  INTEGER NOT NULL,
  actor_id   INTEGER,
  event      TEXT NOT NULL,       -- created | merchant_msg | staff_msg | taken | waiting | escalated | resolved | closed | reopened | rated | sla_alert
  detail     TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_ticket ON ticket_events (ticket_id);

CREATE TABLE IF NOT EXISTS sessions (
  tg_id      INTEGER PRIMARY KEY,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oncall (
  week_start TEXT PRIMARY KEY,     -- Monday, YYYY-MM-DD (Addis Ababa time)
  tg_id      INTEGER NOT NULL
);
