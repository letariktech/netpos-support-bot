-- Staff invite links from the Admin app (also applied automatically at runtime by src/schema.ts)
CREATE TABLE IF NOT EXISTS staff_invites (
  code       TEXT PRIMARY KEY,      -- used in t.me/<bot>?start=inv_<code>
  name       TEXT NOT NULL,
  role       TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  used_by    INTEGER,
  used_at    TEXT,
  revoked    INTEGER NOT NULL DEFAULT 0
);
