ALTER TABLE direct_messages ADD COLUMN kind TEXT NOT NULL DEFAULT 'text'
  CHECK (kind IN ('text','photo','voice','position'));
ALTER TABLE direct_messages ADD COLUMN media BLOB;
ALTER TABLE direct_messages ADD COLUMN media_type TEXT;
ALTER TABLE direct_messages ADD COLUMN media_expires_at TEXT;
ALTER TABLE direct_messages ADD COLUMN metadata TEXT;
