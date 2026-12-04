CREATE TABLE profile_private_albums (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 60),
  created_at TEXT NOT NULL
);
CREATE INDEX profile_private_albums_owner ON profile_private_albums(owner_id,created_at,id);
CREATE TABLE profile_private_album_photos (
  id TEXT PRIMARY KEY NOT NULL,
  album_id TEXT NOT NULL REFERENCES profile_private_albums(id) ON DELETE CASCADE,
  image BLOB NOT NULL,
  position INTEGER NOT NULL
);
CREATE INDEX profile_private_album_photos_album ON profile_private_album_photos(album_id,position,id);
CREATE TABLE profile_private_album_grants (
  album_id TEXT NOT NULL REFERENCES profile_private_albums(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (album_id, recipient_id)
);
CREATE INDEX profile_private_album_grants_recipient ON profile_private_album_grants(recipient_id,album_id);
CREATE TRIGGER revoke_profile_private_albums_on_block AFTER INSERT ON blocks
BEGIN
  DELETE FROM profile_private_album_grants
  WHERE (recipient_id=NEW.target_id AND album_id IN (SELECT id FROM profile_private_albums WHERE owner_id=NEW.author_id))
     OR (recipient_id=NEW.author_id AND album_id IN (SELECT id FROM profile_private_albums WHERE owner_id=NEW.target_id));
END;
