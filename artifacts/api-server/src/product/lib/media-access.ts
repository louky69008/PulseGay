import type { Database } from "./pulse.ts";
import { ageOf } from "./pulse.ts";
import { subscriptionRights } from "./subscriptions.ts";

export async function mediaAccount(db: Database, id: string) {
  const account = await db.prepare("SELECT subscription_tier,subscription_until,role,birthdate,consent_at FROM members WHERE id=?")
    .bind(id).first();
  return account?.consent_at && ageOf(String(account.birthdate)) >= 18 ? account : null;
}

export async function canAccessMessage(db: Database, viewer: string, messageId: string | null, matchMessageId: string | null, writing = false) {
  if (Boolean(messageId) === Boolean(matchMessageId) ||
      (messageId != null && typeof messageId !== "string") ||
      (matchMessageId != null && typeof matchMessageId !== "string")) return false;
  const row = matchMessageId
    ? await db.prepare("SELECT sender_id,recipient_id FROM match_messages WHERE id=?").bind(matchMessageId).first()
    : await db.prepare(`SELECT m.sender_id,a.applicant_id,c.owner_id,c.cancelled_at,a.status FROM messages m
        JOIN applications a ON a.id=m.application_id JOIN chills c ON c.id=a.chill_id WHERE m.id=?`).bind(messageId).first();
  if (!row || (writing && row.sender_id !== viewer)) return false;
  const participants = matchMessageId ? [String(row.sender_id), String(row.recipient_id)] : [String(row.applicant_id), String(row.owner_id)];
  if (!participants.includes(viewer) || row.cancelled_at || row.status === "rejected") return false;
  const peer = participants.find((id) => id !== viewer);
  if (!peer) return false;
  const blocked = await db.prepare("SELECT 1 FROM blocks WHERE (author_id=?1 AND target_id=?2) OR (author_id=?2 AND target_id=?1)")
    .bind(viewer, peer).first();
  if (blocked) return false;
  if (matchMessageId) {
    const matched = await db.prepare(`SELECT 1 FROM likes WHERE author_id=?1 AND target_id=?2
      AND EXISTS(SELECT 1 FROM likes WHERE author_id=?2 AND target_id=?1)`).bind(viewer, peer).first();
    if (!matched) return false;
  }
  return true;
}

export async function canAccessAlbum(db: Database, viewer: string, owner: string, granted: string) {
  if (viewer !== owner && viewer !== granted) return false;
  const [account, ownerAccount] = await Promise.all([mediaAccount(db, viewer), mediaAccount(db, owner)]);
  if (!subscriptionRights(account).privateAlbums || !subscriptionRights(ownerAccount).privateAlbums) return false;
  return !await db.prepare("SELECT 1 FROM blocks WHERE (author_id=?1 AND target_id=?2) OR (author_id=?2 AND target_id=?1)")
    .bind(owner, granted).first();
}
