-- AfroMessage SMS log (applied automatically by src/schema.ts; kept here for reference)
CREATE TABLE IF NOT EXISTS sms_log ( id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ticket_id INTEGER, phone TEXT NOT NULL, kind TEXT NOT NULL, ok INTEGER NOT NULL, provider_id TEXT, error TEXT );
CREATE INDEX IF NOT EXISTS idx_sms_at ON sms_log (at);
CREATE INDEX IF NOT EXISTS idx_sms_ticket ON sms_log (ticket_id);
