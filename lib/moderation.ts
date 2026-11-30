import { canModerate as roleCanModerate } from "./roles.ts";

type ReportKind = "member" | "chill" | "message";

/** Bootstrap optionnel par e-mail env — le rôle DB reste la source principale. */
export function isEmailModerator(
  email: string | undefined,
  configured: string | undefined,
) {
  return Boolean(
    email &&
      configured &&
      email.toLowerCase() === configured.trim().toLowerCase(),
  );
}

/** @deprecated Prefer canAccessModeration */
export function isModerator(
  email: string | undefined,
  configured: string | undefined,
) {
  return isEmailModerator(email, configured);
}

export function canAccessModeration(
  user: { email?: string; role?: string } | null | undefined,
  configuredEmail: string | undefined,
) {
  if (!user) return false;
  return roleCanModerate(user.role) || isEmailModerator(user.email, configuredEmail);
}

export function reportQueue(db: D1Database) {
  return db
    .prepare(
      `
    SELECT r.id,r.kind,r.target_id,r.reason,r.created_at,r.resolved_at,r.author_id,
      CASE r.kind
        WHEN 'member' THEN (SELECT pseudo FROM members WHERE id=r.target_id)
        WHEN 'chill' THEN (SELECT title FROM chills WHERE id=r.target_id)
        WHEN 'message' THEN COALESCE(
          (SELECT body FROM messages WHERE id=r.target_id),
          (SELECT body FROM match_messages WHERE id=r.target_id))
      END AS subject,
      (SELECT pseudo FROM members WHERE id=r.author_id) AS reporter,
      CASE WHEN r.kind='member' THEN (SELECT suspended_at FROM members WHERE id=r.target_id) ELSE NULL END AS target_suspended_at
    FROM reports r
    ORDER BY r.resolved_at IS NOT NULL, r.created_at DESC
    LIMIT 100
  `,
    )
    .all<{
      id: string;
      kind: ReportKind;
      target_id: string;
      reason: string;
      created_at: string;
      resolved_at: string | null;
      author_id: string;
      subject: string | null;
      reporter: string | null;
      target_suspended_at: string | null;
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
    db.prepare("UPDATE reports SET resolved_at=? WHERE id=? AND resolved_at IS NULL").bind(now, reportId),
  ]);
}

export async function opsDashboard(db: D1Database) {
  const now = new Date().toISOString();
  return db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM members) AS members,
        (SELECT COUNT(*) FROM members WHERE suspended_at IS NOT NULL) AS suspended,
        (SELECT COUNT(*) FROM chills WHERE cancelled_at IS NULL AND starts_at > ?1) AS chills,
        (SELECT COUNT(*) FROM chills WHERE cancelled_at IS NULL AND starts_at > ?1 AND category='soiree') AS after_listings,
        (SELECT COUNT(*) FROM member_rooms WHERE room='trans-trav') AS room_trans,
        (SELECT COUNT(*) FROM member_rooms WHERE room='pompeurs') AS room_pompeurs,
        (SELECT COUNT(*) FROM reports WHERE resolved_at IS NULL) AS open_reports,
        (SELECT COUNT(*) FROM support_tickets WHERE status IN ('open','in_progress')) AS open_tickets,
        (SELECT COUNT(*) FROM advertisements WHERE active=1) AS active_ads
      `,
    )
    .bind(now)
    .first<{
      members: number;
      suspended: number;
      chills: number;
      after_listings: number;
      room_trans: number;
      room_pompeurs: number;
      open_reports: number;
      open_tickets: number;
      active_ads: number;
    }>();
}
