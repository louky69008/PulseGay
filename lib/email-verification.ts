import { authResponseHeaders, hashAuthToken, newAuthToken, readAuthJson, type AuthDatabase } from "./auth-request.ts";
import type { ResetMailer } from "./reset-mail.ts";

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: authResponseHeaders });
const DAY = 24 * 60 * 60_000;

export type VerificationDelivery = "sent" | "disabled" | "failed" | "limited" | "verified" | "unavailable";

// Appelée après inscription ou depuis le compte connecté. Jamais de jeton dans la réponse HTTP.
export async function sendEmailVerification(db: AuthDatabase, memberId: string, mailer: ResetMailer | null): Promise<VerificationDelivery> {
  if (!mailer) return "disabled";
  try {
    const member = await db.prepare("SELECT email,email_verified_at FROM members WHERE id=? AND password_hash IS NOT NULL")
      .bind(memberId).first<{ email: string; email_verified_at: string | null }>();
    if (!member?.email) return "unavailable";
    if (member.email_verified_at) return "verified";
    const token = newAuthToken();
    const id = crypto.randomUUID();
    const now = new Date();
    const inserted = await db.prepare(
      `INSERT INTO email_verifications (id,member_id,email,token_hash,expires_at,created_at)
       SELECT ?1,id,email,?3,?4,?5 FROM members WHERE id=?2 AND email_verified_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM email_verifications WHERE member_id=?2 AND created_at>=?6)
       AND (SELECT COUNT(*) FROM email_verifications WHERE member_id=?2 AND created_at>=?7)<5`,
    ).bind(id, memberId, await hashAuthToken(token), new Date(now.getTime() + DAY).toISOString(),
      now.toISOString(), new Date(now.getTime() - 60_000).toISOString(),
      new Date(now.getTime() - 3_600_000).toISOString()).run();
    if (!inserted.meta.changes) return "limited";
    // La destination exacte stockée avec le jeton empêche de valider une autre adresse.
    const verification = await db.prepare("SELECT email FROM email_verifications WHERE id=?")
      .bind(id).first<{ email: string }>();
    let sent = false;
    try {
      sent = Boolean(verification && await mailer.send(verification.email, `${mailer.origin}/verifier-email#token=${token}`));
    } catch {
      sent = false;
    }
    if (!sent) {
      await db.prepare("UPDATE email_verifications SET used_at=? WHERE id=?").bind(new Date().toISOString(), id).run();
    }
    return sent ? "sent" : "failed";
  } catch {
    return "unavailable";
  }
}

export async function requestEmailVerification(request: Request, db: AuthDatabase, memberId: string | null, mailer: ResetMailer | null) {
  if (!await readAuthJson(request)) return reply({ error: "La demande doit être envoyée depuis PulseGay au format JSON." }, 400);
  if (!memberId) return reply({ error: "Connecte-toi pour vérifier ton adresse e-mail." }, 401);
  const delivery = await sendEmailVerification(db, memberId, mailer);
  switch (delivery) {
    case "verified": return reply({ ok: true, verified: true, message: "Ton adresse est déjà vérifiée." });
    case "sent": return reply({ ok: true, message: "Un lien valable 24 heures a été envoyé. Vérifie aussi les indésirables." });
    case "limited": return reply({ error: "Patiente une minute entre deux demandes (cinq envois maximum par heure)." }, 429);
    case "disabled": return reply({ error: "L’envoi d’e-mails n’est pas encore activé. Ton compte reste utilisable pendant les essais locaux." }, 503);
    default: return reply({ error: "L’envoi est momentanément indisponible. Réessaie plus tard." }, 503);
  }
}

export async function confirmEmailVerification(request: Request, db: AuthDatabase) {
  const body = await readAuthJson(request);
  if (!body) return reply({ error: "La demande doit être envoyée depuis PulseGay au format JSON." }, 400);
  const token = String(body.token ?? "");
  if (!/^[a-f0-9]{64}$/.test(token)) return reply({ error: "Ce lien n’est pas valide." }, 422);
  const invalid = () => reply({ error: "Ce lien est expiré ou déjà utilisé. Demande un nouveau lien depuis ton compte." }, 422);
  try {
    const verification = await db.prepare("SELECT id,member_id,email,expires_at,used_at FROM email_verifications WHERE token_hash=?")
      .bind(await hashAuthToken(token)).first<{ id: string; member_id: string; email: string; expires_at: string; used_at: string | null }>();
    const now = new Date().toISOString();
    if (!verification || verification.used_at || verification.expires_at <= now) return invalid();
    // La mise à jour conditionnelle et l'invalidation des liens forment une seule transaction.
    const results = await db.batch([
      db.prepare(`UPDATE members SET email_verified_at=?1 WHERE id=?2 AND email=?3 AND email_verified_at IS NULL
        AND EXISTS (SELECT 1 FROM email_verifications WHERE id=?4 AND member_id=?2 AND email=?3 AND used_at IS NULL AND expires_at>?1)`)
        .bind(now, verification.member_id, verification.email, verification.id),
      db.prepare(`UPDATE email_verifications SET used_at=?1 WHERE member_id=?2 AND used_at IS NULL
        AND EXISTS (SELECT 1 FROM members WHERE id=?2 AND email=?3 AND email_verified_at IS NOT NULL)`)
        .bind(now, verification.member_id, verification.email),
    ]);
    return results[0].meta.changes === 1 ? reply({ ok: true, message: "Ton adresse e-mail est vérifiée." }) : invalid();
  } catch {
    return reply({ error: "La vérification est momentanément indisponible." }, 503);
  }
}
