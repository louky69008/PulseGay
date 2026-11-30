import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { canAccessAlbum } from "../../../lib/media-access";
import type { Database } from "../../../lib/pulse";
import {
  ALBUM_IMAGE_TYPES,
  assertUploadType,
  mediaResponseHeaders,
} from "../../../lib/upload-media";

const responseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export const dynamic = "force-dynamic";

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "La base PulseGay est momentanément indisponible." }, { status: 503, headers: responseHeaders });
  }
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "Connexion requise." }, { status: 401, headers: responseHeaders });
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return Response.json({ error: "ID requis." }, { status: 400, headers: responseHeaders });
  }
  const row = await env.DB.prepare(
    "SELECT p.image,p.content_type,a.owner_id,a.granted_to FROM album_photos p JOIN private_albums a ON a.id=p.album_id WHERE p.id = ?",
  )
    .bind(id)
    .first<{ image: ArrayBuffer; content_type: string; owner_id: string; granted_to: string }>();
  if (!row || !await canAccessAlbum(env.DB as unknown as Database, user.userId, row.owner_id, row.granted_to)) {
    return Response.json({ error: "Photo introuvable." }, { status: 404, headers: responseHeaders });
  }
  const sniffed = assertUploadType(new Uint8Array(row.image), ALBUM_IMAGE_TYPES);
  const contentType = sniffed.ok ? sniffed.contentType : "application/octet-stream";
  return new Response(row.image, {
    headers: mediaResponseHeaders(contentType, sniffed.ok ? "inline" : "attachment"),
  });
}

export const GET = endpoint;
