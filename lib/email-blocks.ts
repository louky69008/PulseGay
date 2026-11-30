import { hashEmailForBlock, type AuthDatabase } from "./auth-request.ts";

type Db = AuthDatabase | D1Database;

/** Persiste un blocage e-mail durable + blocs sur comptes existants partageant l’e-mail. */
export async function recordEmailBlock(
  db: Db,
  authorId: string,
  targetId: string,
  email: string | null | undefined,
) {
  const normalized = String(email ?? "").trim().toLowerCase();
  await db
    .prepare(
      `INSERT INTO blocks (author_id,target_id) VALUES (?1,?2)
       ON CONFLICT(author_id,target_id) DO NOTHING`,
    )
    .bind(authorId, targetId)
    .run();
  if (!normalized) return;
  const emailHash = await hashEmailForBlock(normalized);
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO email_blocks (author_id,email_hash,created_at) VALUES (?1,?2,?3)
       ON CONFLICT(author_id,email_hash) DO NOTHING`,
    )
    .bind(authorId, emailHash, now)
    .run();
  await db
    .prepare(
      `INSERT INTO blocks (author_id,target_id)
       SELECT ?1,m.id FROM members m
       WHERE lower(m.email)=?2 AND m.id<>?1 AND m.id<>?3
       ON CONFLICT(author_id,target_id) DO NOTHING`,
    )
    .bind(authorId, normalized, targetId)
    .run();
}

/** Réapplique les email_blocks vers la table blocks pour un membre (login / register). */
export async function applyEmailBlocksForMember(db: Db, memberId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  const emailHash = await hashEmailForBlock(normalized);
  await db
    .prepare(
      `INSERT INTO blocks (author_id,target_id)
       SELECT eb.author_id,?1 FROM email_blocks eb
       WHERE eb.email_hash=?2 AND eb.author_id<>?1
       ON CONFLICT(author_id,target_id) DO NOTHING`,
    )
    .bind(memberId, emailHash)
    .run();
}
