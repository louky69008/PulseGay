import { ageOf } from "./pulse.ts";

type Row = Record<string, string | number | null>;
type Statement = {
  bind(...values: (string | number)[]): Statement;
  first<T = Row>(): Promise<T | null>;
  all<T = Row>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
};
type Database = { prepare(sql: string): Statement };

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const result = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });

const position = (row: Row) => ({
  mode: row.mode,
  latitude: Number(row.latitude) / 1_000_000,
  longitude: Number(row.longitude) / 1_000_000,
  updatedAt: row.updated_at,
});

export async function handleMemberMap(
  request: Request,
  db: Database,
  viewerId: string | null,
) {
  if (!viewerId) return result({ error: "Connecte-toi à PulseGay pour continuer." }, 401);
  try {
    const viewer = await db
      .prepare("SELECT birthdate,consent_at FROM members WHERE id=?")
      .bind(viewerId)
      .first();
    if (!viewer?.consent_at || !(ageOf(String(viewer.birthdate)) >= 18))
      return result({ error: "Complète ton profil et confirme ta majorité." }, 403);

    if (request.method === "POST") {
      if (request.headers.get("Origin") !== new URL(request.url).origin)
        return result({ error: "Cette action doit être effectuée depuis le site PulseGay." }, 403);
      if (!request.headers.get("Content-Type")?.startsWith("application/json"))
        return result({ error: "Format de données invalide." }, 415);
      const raw = await request.text();
      if (raw.length > 1000)
        return result({ error: "La demande est trop volumineuse." }, 413);
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return result({ error: "La demande est invalide." }, 400);
      }
      if (!body || typeof body !== "object" || Array.isArray(body))
        return result({ error: "La demande est invalide." }, 400);
      const input = body as Record<string, unknown>;
      if (input.mode === "hidden") {
        await db.prepare("DELETE FROM member_locations WHERE member_id=?").bind(viewerId).run();
        return result({ ok: true });
      }
      if (
        (input.mode !== "approximate" && input.mode !== "exact") ||
        typeof input.latitude !== "number" ||
        typeof input.longitude !== "number" ||
        !Number.isFinite(input.latitude) ||
        !Number.isFinite(input.longitude) ||
        Math.abs(input.latitude) > 85 ||
        Math.abs(input.longitude) > 180
      )
        return result({ error: "Position ou choix de partage invalide." }, 422);

      const latitude = Math.round(
        (input.mode === "approximate"
          ? Math.round(input.latitude / 0.02) * 0.02
          : input.latitude) * 1_000_000,
      );
      const longitude = Math.round(
        (input.mode === "approximate"
          ? Math.round(input.longitude / 0.02) * 0.02
          : input.longitude) * 1_000_000,
      );
      await db.prepare(
        `INSERT INTO member_locations (member_id,mode,latitude,longitude,updated_at)
         VALUES (?,?,?,?,?)
         ON CONFLICT(member_id) DO UPDATE SET mode=excluded.mode,
           latitude=excluded.latitude,longitude=excluded.longitude,
           updated_at=excluded.updated_at`,
      ).bind(viewerId, input.mode, latitude, longitude, new Date().toISOString()).run();
      return result({ ok: true });
    }

    if (request.method !== "GET")
      return result({ error: "Méthode indisponible." }, 405);

    const own = await db.prepare(
      "SELECT mode,latitude,longitude,updated_at FROM member_locations WHERE member_id=?",
    ).bind(viewerId).first();
    const members = (await db.prepare(
      `SELECT m.id,m.pseudo,m.city,m.birthdate,l.mode,l.latitude,l.longitude,l.updated_at,
         EXISTS(SELECT 1 FROM portraits p WHERE p.member_id=m.id) AS has_photo
       FROM member_locations l JOIN members m ON m.id=l.member_id
       WHERE m.id<>?1 AND m.consent_at IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM blocks b WHERE
             (b.author_id=?1 AND b.target_id=m.id)
             OR (b.target_id=?1 AND b.author_id=m.id)
         )
       ORDER BY m.pseudo COLLATE NOCASE,m.id`,
    ).bind(viewerId).all()).results
      .filter((member) => ageOf(String(member.birthdate)) >= 18)
      .map((member) => ({
        id: member.id,
        pseudo: member.pseudo,
        city: member.city,
        photo: member.has_photo
          ? `/api/portrait?id=${encodeURIComponent(String(member.id))}`
          : null,
        ...position(member),
      }));
    return result({ own: own ? position(own) : null, members });
  } catch (error) {
    console.error(
      "PulseGay: échec de la carte",
      error instanceof Error ? error.name : "Unknown",
    );
    return result({ error: "La carte est momentanément indisponible." }, 500);
  }
}
