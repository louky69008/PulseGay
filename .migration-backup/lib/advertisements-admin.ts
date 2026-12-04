import { AD_COLUMNS, type AdsDatabase, type AdvertisementRow, safeAdvertisementUrl } from "./advertisements.ts";
import { readAuthJson, authResponseHeaders } from "./auth-request.ts";
import { sanitizeAdvertisementImage } from "./portrait.ts";

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: authResponseHeaders });
const validId = (value: unknown) => typeof value === "string" && /^[\w-]{1,80}$/.test(value);
function text(value: unknown, min: number, max: number) {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max ? value.trim() : null;
}
function date(value: unknown): string | null | false {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  return new Date(value).toISOString();
}

export async function manageAdvertisements(request: Request, db: AdsDatabase, viewerId: string | null) {
  if (!viewerId) return reply({ error: "Connexion administrateur requise." }, 401);
  const viewer = await db.prepare("SELECT role FROM members WHERE id=?").bind(viewerId).first<{ role: string }>();
  if (viewer?.role !== "admin") return reply({ error: "Droits administrateur requis." }, 403);
  if (request.method === "GET") {
    const rows = await db.prepare(`SELECT ${AD_COLUMNS} FROM advertisements ORDER BY created_at DESC,id LIMIT 50`).all<AdvertisementRow>();
    return reply({ advertisements: rows.results.map((row) => ({ ...row,
      image: row.has_image ? `/api/advertisements/image?id=${encodeURIComponent(row.id)}` : null })) });
  }
  const body = await readAuthJson(request);
  if (!body) return reply({ error: "Requête JSON depuis PulseGay requise." }, 400);
  if (body.action === "toggle") {
    if (!validId(body.id) || typeof body.active !== "boolean") return reply({ error: "Paramètres invalides." }, 422);
    const result = await db.prepare("UPDATE advertisements SET active=?,updated_at=? WHERE id=?")
      .bind(Number(body.active), new Date().toISOString(), String(body.id)).run();
    return result.meta.changes ? reply({ ok: true }) : reply({ error: "Campagne introuvable." }, 404);
  }
  if (body.action !== "save") return reply({ error: "Action inconnue." }, 400);
  const advertiser = text(body.advertiser, 2, 70), title = text(body.title, 3, 80), description = text(body.description, 5, 180);
  const destination = safeAdvertisementUrl(body.destination);
  const starts = date(body.starts_at), ends = date(body.ends_at);
  if (!advertiser || !title || !description || !destination || starts === false || ends === false ||
      (starts && ends && starts >= ends) || typeof body.active !== "boolean") {
    return reply({ error: "Vérifie les textes, le lien HTTPS et les dates de la campagne." }, 422);
  }
  const now = new Date().toISOString();
  if (body.id != null && body.id !== "") {
    if (!validId(body.id)) return reply({ error: "Identifiant invalide." }, 422);
    const result = await db.prepare("UPDATE advertisements SET advertiser=?,title=?,description=?,destination=?,starts_at=?,ends_at=?,active=?,updated_at=? WHERE id=?")
      .bind(advertiser, title, description, destination, starts, ends, Number(body.active), now, String(body.id)).run();
    return result.meta.changes ? reply({ ok: true, id: body.id }) : reply({ error: "Campagne introuvable." }, 404);
  }
  const id = crypto.randomUUID();
  const result = await db.prepare(`INSERT INTO advertisements(id,advertiser,title,description,destination,starts_at,ends_at,active,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM advertisements)<50`)
    .bind(id, advertiser, title, description, destination, starts, ends, Number(body.active), now, now).run();
  return result.meta.changes ? reply({ ok: true, id }, 201) : reply({ error: "Limite de 50 campagnes atteinte. Réutilise une campagne existante." }, 409);
}

export async function uploadAdvertisementImage(request: Request, db: AdsDatabase, viewerId: string | null) {
  if (!viewerId) return reply({ error: "Connexion requise." }, 401);
  const viewer = await db.prepare("SELECT role FROM members WHERE id=?").bind(viewerId).first<{ role: string }>();
  if (viewer?.role !== "admin") return reply({ error: "Droits administrateur requis." }, 403);
  if (request.method !== "POST" || request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "Origine refusée." }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > 350_000) return reply({ error: "Visuel trop volumineux." }, 413);
  const id = new URL(request.url).searchParams.get("id");
  if (!validId(id)) return reply({ error: "Identifiant invalide." }, 422);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Visuel requis." }, 422);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > 300_000) { await reader.cancel(); return reply({ error: "Maximum 300 Ko." }, 413); }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (request.headers.get("content-type") !== "image/webp") return reply({ error: "Image WebP requise." }, 415);
  const clean = sanitizeAdvertisementImage(bytes);
  if (!clean) return reply({ error: "WebP invalide, trop grand ou contenant des métadonnées. Maximum 300 Ko et 1024 px." }, 422);
  const result = await db.prepare("UPDATE advertisements SET image=?,updated_at=? WHERE id=?")
    .bind(clean, new Date().toISOString(), id).run();
  return result.meta.changes ? reply({ ok: true }) : reply({ error: "Campagne introuvable." }, 404);
}
