import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json(
      { error: "La base PulseGay est momentanément indisponible." },
      { status: 503, headers: responseHeaders },
    );
  }
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Connecte-toi à PulseGay pour continuer." }, { status: 401, headers: responseHeaders });
  }

  const url = new URL(request.url);

  if (request.method === "GET") {
    const targetId = url.searchParams.get("target");
    if (targetId) {
      // Check if album exists and user has access
      const album = await env.DB.prepare(
        "SELECT id FROM private_albums WHERE owner_id = ? AND granted_to = ?",
      )
        .bind(targetId, user.userId)
        .first<{ id: string }>();
      if (!album) {
        return Response.json({ error: "Album introuvable ou accès refusé." }, { status: 404, headers: responseHeaders });
      }
      const photos = await env.DB.prepare(
        "SELECT id, content_type, created_at FROM album_photos WHERE album_id = ? ORDER BY created_at DESC",
      )
        .bind(album.id)
        .all<{ id: string; content_type: string; created_at: string }>();
      return Response.json(
        {
          albumId: album.id,
          photos: photos.results.map((p) => ({
            id: p.id,
            url: `/api/album-photo?id=${p.id}`,
            content_type: p.content_type,
            created_at: p.created_at,
          })),
        },
        { headers: responseHeaders },
      );
    }

    // List albums granted to this user
    const albums = await env.DB.prepare(
      "SELECT pa.id, pa.owner_id, m.pseudo FROM private_albums pa JOIN members m ON m.id = pa.owner_id WHERE pa.granted_to = ?",
    )
      .bind(user.userId)
      .all<{ id: string; owner_id: string; pseudo: string }>();
    return Response.json({ albums: albums.results }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    const formData = await request.formData().catch(() => null);
    if (formData) {
      // Upload photo to album
      const file = formData.get("file") as File | null;
      const albumId = formData.get("album_id") as string | null;
      if (!file || !albumId) {
        return Response.json({ error: "Fichier et album requis." }, { status: 422, headers: responseHeaders });
      }
      // Verify ownership
      const album = await env.DB.prepare(
        "SELECT owner_id FROM private_albums WHERE id = ?",
      )
        .bind(albumId)
        .first<{ owner_id: string }>();
      if (!album || album.owner_id !== user.userId) {
        return Response.json({ error: "Accès refusé." }, { status: 403, headers: responseHeaders });
      }
      if (file.size > 5 * 1024 * 1024) {
        return Response.json({ error: "Le fichier ne doit pas dépasser 5 Mo." }, { status: 422, headers: responseHeaders });
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const bytes = await file.arrayBuffer();
      await env.DB.prepare(
        "INSERT INTO album_photos (id, album_id, image, content_type, created_at) VALUES (?, ?, ?, ?, ?)",
      )
        .bind(id, albumId, bytes, file.type || "image/webp", now)
        .run();
      return Response.json({ ok: true, id, url: `/api/album-photo?id=${id}` }, { status: 201, headers: responseHeaders });
    }

    // Create album (grant access)
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "La demande est invalide." }, { status: 400, headers: responseHeaders });
    }
    const targetId = String(body.target_id ?? "");
    if (!targetId || targetId === user.userId) {
      return Response.json({ error: "Membre cible invalide." }, { status: 422, headers: responseHeaders });
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    try {
      await env.DB.prepare(
        "INSERT INTO private_albums (id, owner_id, granted_to, created_at) VALUES (?, ?, ?, ?)",
      )
        .bind(id, user.userId, targetId, now)
        .run();
    } catch {
      return Response.json({ error: "Album déjà existant." }, { status: 409, headers: responseHeaders });
    }
    return Response.json({ ok: true, id }, { status: 201, headers: responseHeaders });
  }

  return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers: responseHeaders });
}

export const GET = endpoint;
export const POST = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/album/route.ts"