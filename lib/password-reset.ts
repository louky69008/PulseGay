import { hashPassword, isValidEmail, normalizeEmail } from "./auth.ts";

import type { ResetMailer } from "./reset-mail.ts";

type Row = Record<string, string | number | null>;
type RunResult = { meta: { changes: number } };
type Statement = {
  bind(...values: (string | number | null)[]): Statement;
  first<T = Row>(): Promise<T | null>;
  run(): Promise<RunResult>;
};
type Database = {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<RunResult[]>;
};

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const HALF_HOUR = 30 * 60 * 1000;

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readJson(request: Request) {
  if (request.method !== "POST" ||
      request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function requestPasswordReset(request: Request, db: Database, mailer: ResetMailer | null) {
  const body = await readJson(request);
  if (!body) return reply({ error: "La demande doit être envoyée depuis PulseGay au format JSON." }, 400);
  if (!mailer) return reply({ error: "L’envoi d’e-mails n’est pas encore activé. Aucun lien ne peut être envoyé pour le moment." }, 503);
  const neutral = () => reply({ ok: true, message: "Si un compte correspond à cette adresse, tu recevras un lien valable 30 minutes. Vérifie aussi les indésirables." });
  const email = normalizeEmail(String(body.email ?? ""));
  if (!isValidEmail(email) || email.length > 254) return neutral();
  try {
    const member = await db.prepare("SELECT id FROM members WHERE lower(email)=? AND password_hash IS NOT NULL").bind(email).first<{ id: string }>();
    if (!member) return neutral();
    const token = [...crypto.getRandomValues(new Uint8Array(32))]
      .map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const id = crypto.randomUUID();
    const now = new Date();
    const inserted = await db.prepare(
      `INSERT INTO password_resets (id,member_id,token_hash,expires_at,created_at)
       SELECT ?1,?2,?3,?4,?5
       WHERE NOT EXISTS (SELECT 1 FROM password_resets WHERE member_id=?2 AND created_at>=?6)
       AND (SELECT COUNT(*) FROM password_resets WHERE member_id=?2 AND created_at>=?7)<5`,
    ).bind(id, member.id, await sha256(token), new Date(now.getTime() + HALF_HOUR).toISOString(),
      now.toISOString(), new Date(now.getTime() - 60_000).toISOString(),
      new Date(now.getTime() - 3_600_000).toISOString()).run();
    if (!inserted.meta.changes) return neutral();
    let sent = false;
    try {
      // L'origine vient de la configuration, jamais du Host envoyé par un visiteur.
      sent = await mailer.send(email, `${mailer.origin}/reinitialiser#token=${token}`);
    } catch {
      sent = false;
    }
    if (!sent) {
      await db.prepare("UPDATE password_resets SET used_at=? WHERE id=?").bind(new Date().toISOString(), id).run();
    }
    return neutral();
  } catch {
    return reply({ error: "La réinitialisation est momentanément indisponible." }, 503);
  }
}

export async function confirmPasswordReset(request: Request, db: Database) {
  const body = await readJson(request);
  if (!body) return reply({ error: "La demande doit être envoyée depuis PulseGay au format JSON." }, 400);
  const token = String(body.token ?? "");
  const password = String(body.password ?? "");
  if (!/^[a-f0-9]{64}$/.test(token)) return reply({ error: "Ce lien n’est pas valide." }, 422);
  if (password.length < 8 || password.length > 128) {
    return reply({ error: "Le mot de passe doit comporter entre 8 et 128 caractères." }, 422);
  }
  const invalid = () => reply({ error: "Ce lien est expiré ou déjà utilisé. Demande-en un nouveau." }, 422);
  try {
    const reset = await db.prepare(
      "SELECT id,member_id,expires_at,used_at FROM password_resets WHERE token_hash=?",
    ).bind(await sha256(token)).first<{ id: string; member_id: string; expires_at: string; used_at: string | null }>();
    if (!reset || reset.used_at || reset.expires_at <= new Date().toISOString()) return invalid();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();
    // D1 batch est transactionnel : deux usages simultanés ne peuvent pas tous deux réussir.
    const results = await db.batch([
      db.prepare(`UPDATE members SET password_hash=?1,session_version=session_version+1 WHERE id=?2
        AND EXISTS (SELECT 1 FROM password_resets WHERE id=?3 AND member_id=?2 AND used_at IS NULL AND expires_at>?4)`)
        .bind(passwordHash, reset.member_id, reset.id, now),
      db.prepare(`UPDATE password_resets SET used_at=?1 WHERE member_id=?2 AND used_at IS NULL
        AND EXISTS (SELECT 1 FROM members WHERE id=?2 AND password_hash=?3)`)
        .bind(now, reset.member_id, passwordHash),
    ]);
    return results[0].meta.changes === 1 ? reply({ ok: true }) : invalid();
  } catch {
    return reply({ error: "La réinitialisation est momentanément indisponible." }, 503);
  }
}
