CREATE TABLE direct_messages (
  id TEXT PRIMARY KEY NOT NULL,
  sender_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX direct_messages_sender ON direct_messages(sender_id,recipient_id,created_at);
CREATE INDEX direct_messages_recipient ON direct_messages(recipient_id,sender_id,created_at);
