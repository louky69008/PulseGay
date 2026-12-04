import { ACTIVE_AD_SQL, type AdsDatabase } from "./advertisements.ts";
import { subscriptionRights } from "./subscriptions.ts";
import { ageOf } from "./pulse.ts";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export async function advertisementImage(request: Request, db: AdsDatabase, viewerId: string | null) {
  if (!viewerId) return Response.json({ error: "Connexion requise." }, { status: 401, headers });
  const viewer = await db.prepare("SELECT role,subscription_tier,subscription_until,birthdate,consent_at FROM members WHERE id=?")
    .bind(viewerId).first<{ role: string; subscription_tier: string; subscription_until: string | null; birthdate: string; consent_at: string }>();
  if (!viewer?.consent_at || !(ageOf(viewer.birthdate) >= 18)) return Response.json({ error: "Profil adulte requis." }, { status: 403, headers });
  const admin = viewer.role === "admin";
  if (!admin && !subscriptionRights(viewer).showAdvertisements) return new Response(null, { status: 404, headers });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[\w-]{1,80}$/.test(id)) return new Response(null, { status: 404, headers });
  const query = admin ? db.prepare("SELECT image FROM advertisements WHERE id=? AND image IS NOT NULL").bind(id)
    : db.prepare(`SELECT image FROM advertisements WHERE id=?2 AND image IS NOT NULL AND ${ACTIVE_AD_SQL}`).bind(new Date().toISOString(), id);
  const row = await query.first<{ image: ArrayBuffer | Uint8Array }>();
  return row ? new Response(new Uint8Array(row.image).slice().buffer, { headers: { ...headers, "Content-Type": "image/webp" } }) : new Response(null, { status: 404, headers });
}
