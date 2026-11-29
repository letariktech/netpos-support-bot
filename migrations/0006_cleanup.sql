-- Tidy chats (also applied automatically at runtime by src/schema.ts)
CREATE TABLE IF NOT EXISTS cleanup (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id    INTEGER NOT NULL,
  message_id INTEGER NOT NULL,
  delete_at  TEXT NOT NULL
);
ALTER TABLE tickets ADD COLUMN ping_msg_id INTEGER;   -- "new ticket" ping, deleted once taken
