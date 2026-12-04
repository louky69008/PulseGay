CREATE TABLE IF NOT EXISTS member_profile_details (
  member_id TEXT PRIMARY KEY NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  tagline TEXT NOT NULL DEFAULT '',
  languages TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(languages)),
  interests TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(interests)),
  pronouns TEXT NOT NULL DEFAULT '',
  meeting_types TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(meeting_types)),
  seeking TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  mobility TEXT NOT NULL DEFAULT '',
  oral_role TEXT NOT NULL DEFAULT '',
  public_fields TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(public_fields))
);
