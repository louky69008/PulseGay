import { env } from "cloudflare:workers";

export const dynamic = "force-dynamic";

async function endpoint(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "La base PulseGay est momentanément indisponible." }, { status: 503 });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return Response.json({ error: "ID requis." }, { status: 400 });
  }
  const row = await env.DB.prepare(
    "SELECT image, content_type FROM album_photos WHERE id = ?",
  )
    .bind(id)
    .first<{ image: ArrayBuffer; content_type: string }>();
  if (!row) {
    return Response.json({ error: "Photo introuvable." }, { status: 404 });
  }
  return new Response(row.image, {
    headers: {
      "Content-Type": row.content_type,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export const GET = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/album-photo/route.ts"