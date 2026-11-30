import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { mediaAccount, canAccessAlbum } from "../../../lib/media-access";
import { subscriptionRights } from "../../../lib/subscriptions";
import type { Database } from "../../../lib/pulse";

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

  const db = env.DB as unknown as Database;
  const account = await mediaAccount(db, user.userId);
  if (!account || !subscriptionRights(account).privateAlbums) return Response.json({ error: "Les albums privés nécessitent Essentiel ou Libre." }, { status: 403, headers: responseHeaders });
  if (request.method === "POST" && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Origine refusée." }, { status: 403, headers: responseHeaders });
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
      if (!album || !await canAccessAlbum(db, user.userId, targetId, user.userId)) {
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
    const allowed = await Promise.all(albums.results.map(async (album) =>
      await canAccessAlbum(db, user.userId, album.owner_id, user.userId) ? album : null));
    return Response.json({ albums: allowed.filter(Boolean) }, { headers: responseHeaders });
  }

  if (request.method === "POST") {
    const formData = request.headers.get("content-type")?.startsWith("multipart/form-data") ? await request.formData().catch(() => null) : null;
    if (formData) {
      // Upload photo to album
      const file = formData.get("file") as File | null;
      const albumId = formData.get("album_id") as string | null;
      if (!file || !albumId) {
        return Response.json({ error: "Fichier et album requis." }, { status: 422, headers: responseHeaders });
      }
      // Verify ownership
      const album = await env.DB.prepare(
        "SELECT owner_id,granted_to FROM private_albums WHERE id = ?",
      )
        .bind(albumId)
        .first<{ owner_id: string; granted_to: string }>();
      if (!album || album.owner_id !== user.userId || !await canAccessAlbum(db, user.userId, album.owner_id, album.granted_to)) {
        return Response.json({ error: "Accès refusé." }, { status: 403, headers: responseHeaders });
      }
      if (file.size > 5 * 1024 * 1024) {
        return Response.json({ error: "Le fichier ne doit pas dépasser 5 Mo." }, { status: 422, headers: responseHeaders });
      }
      const { assertUploadType, ALBUM_IMAGE_TYPES } = await import("../../../lib/upload-media");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const checked = assertUploadType(bytes, ALBUM_IMAGE_TYPES);
      if (!checked.ok) {
        return Response.json({ error: checked.error }, { status: 422, headers: responseHeaders });
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO album_photos (id, album_id, image, content_type, created_at) VALUES (?, ?, ?, ?, ?)",
      )
        .bind(id, albumId, bytes, checked.contentType, now)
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
    const target = await mediaAccount(db, targetId);
    const blocked = await env.DB.prepare("SELECT 1 FROM blocks WHERE (author_id=?1 AND target_id=?2) OR (author_id=?2 AND target_id=?1)").bind(user.userId, targetId).first();
    if (!target || blocked) return Response.json({ error: "Membre indisponible." }, { status: 404, headers: responseHeaders });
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
