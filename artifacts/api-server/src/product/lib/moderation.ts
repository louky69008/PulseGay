type ReportKind = "member" | "chill" | "message";

export function isModerator(
  email: string | undefined,
  configured: string | undefined,
) {
  return Boolean(
    email &&
      configured &&
      email.toLowerCase() === configured.trim().toLowerCase(),
  );
}

export function reportQueue(db: D1Database) {
  return db
    .prepare(
      `
    SELECT r.id,r.kind,r.reason,r.created_at,r.resolved_at,
      CASE r.kind
        WHEN 'member' THEN (SELECT pseudo FROM members WHERE id=r.target_id)
        WHEN 'chill' THEN (SELECT title FROM chills WHERE id=r.target_id)
        WHEN 'message' THEN COALESCE(
          (SELECT body FROM messages WHERE id=r.target_id),
          (SELECT body FROM match_messages WHERE id=r.target_id),
          (SELECT body FROM direct_messages WHERE id=r.target_id))
      END AS subject
    FROM reports r
    ORDER BY r.resolved_at IS NOT NULL, r.created_at DESC
    LIMIT 100
  `,
    )
    .all<{
      id: string;
      kind: ReportKind;
      reason: string;
      created_at: string;
      resolved_at: string | null;
      subject: string | null;
    }>();
}

export function removeReportedMessage(
  db: D1Database,
  reportId: string,
  targetId: string,
  now: string,
) {
  const unresolved = "EXISTS (SELECT 1 FROM reports WHERE id=? AND kind='message' AND resolved_at IS NULL)";
  return db.batch([
    db.prepare(`DELETE FROM messages WHERE id=? AND ${unresolved}`).bind(targetId, reportId),
    db.prepare(`DELETE FROM match_messages WHERE id=? AND ${unresolved}`).bind(targetId, reportId),
    db.prepare(`DELETE FROM direct_messages WHERE id=? AND ${unresolved}`).bind(targetId, reportId),
    db.prepare("UPDATE reports SET resolved_at=? WHERE id=? AND resolved_at IS NULL").bind(now, reportId),
  ]);
}
