CREATE TABLE member_favorites (
  author_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (author_id, target_id),
  CHECK (author_id <> target_id)
);
CREATE INDEX member_favorites_target ON member_favorites(target_id);
