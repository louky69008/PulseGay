---
name: Imported database boundary
description: Why the port retains D1 and isolates development data instead of replacing the database.
---
Retain the imported app's Cloudflare D1 database rather than silently converting it to Replit PostgreSQL. The import contained schema migrations, not a live database connection or export.

**Why:** The migration must preserve the original product and data, and no database replacement was authorized.

**How to apply:** Local preview uses an isolated SQLite development database. Never describe this as migrated production data. Connect the original D1 service before publishing; do not silently initialize an empty production database. Remote database, mail delivery, and optional external services require their original configuration. Legacy ChatGPT-injected identity headers must not be trusted outside the original host; retain the app's signed email/password sessions.
