type Statement = {
  bind(...values: (string | Uint8Array)[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
};
type Database = { prepare(query: string): Statement };

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const MAX_BYTES = 300_000;
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers });

function validWebP(bytes: Uint8Array): boolean {
  if (bytes.length < 20 || bytes.length > MAX_BYTES) return false;
  const decoder = new TextDecoder("ascii");
  const tag = (at: number) => decoder.decode(bytes.subarray(at, at + 4));
  const u32 = (at: number) =>
    new DataView(bytes.buffer, bytes.byteOffset + at, 4).getUint32(0, true);
  if (tag(0) !== "RIFF" || tag(8) !== "WEBP" || u32(4) !== bytes.length - 8)
    return false;
  let offset = 12;
  let image = false;
  let extended = false;
  let alpha = false;
  let iccFlag = false;
  let icc = false;
  let canvas: [number, number] | null = null;
  let frame: [number, number] | null = null;
  const bounded = (width: number, height: number) =>
    width > 0 &&
    height > 0 &&
    width <= 1024 &&
    height <= 1024 &&
    width * height <= 1_000_000;
  while (offset + 8 <= bytes.length) {
    const type = tag(offset);
    const size = u32(offset + 4);
    const end = offset + 8 + size + (size & 1);
    if (end > bytes.length) return false;
    if (type === "EXIF" || type === "XMP ") return false;
    if (type === "VP8X") {
      if (extended || image || size !== 10 || offset !== 12) return false;
      // ICC is stripped before storage; reject EXIF, XMP, animation and reserved flags.
      if (
        bytes[offset + 8] & ~0x30 ||
        bytes[offset + 9] ||
        bytes[offset + 10] ||
        bytes[offset + 11]
      )
        return false;
      iccFlag = Boolean(bytes[offset + 8] & 0x20);
      const width =
        1 +
        bytes[offset + 12] +
        (bytes[offset + 13] << 8) +
        (bytes[offset + 14] << 16);
      const height =
        1 +
        bytes[offset + 15] +
        (bytes[offset + 16] << 8) +
        (bytes[offset + 17] << 16);
      if (!bounded(width, height)) return false;
      canvas = [width, height];
      extended = true;
    } else if (type === "VP8 " || type === "VP8L") {
      if (image || size < (type === "VP8 " ? 10 : 5)) return false;
      let width: number;
      let height: number;
      if (type === "VP8L") {
        if (bytes[offset + 8] !== 0x2f || bytes[offset + 12] & 0xe0)
          return false;
        width = 1 + bytes[offset + 9] + ((bytes[offset + 10] & 0x3f) << 8);
        height =
          1 +
          (bytes[offset + 10] >> 6) +
          (bytes[offset + 11] << 2) +
          ((bytes[offset + 12] & 0x0f) << 10);
      } else {
        if (
          bytes[offset + 8] & 1 ||
          bytes[offset + 11] !== 0x9d ||
          bytes[offset + 12] !== 0x01 ||
          bytes[offset + 13] !== 0x2a
        )
          return false;
        width = (bytes[offset + 14] | (bytes[offset + 15] << 8)) & 0x3fff;
        height = (bytes[offset + 16] | (bytes[offset + 17] << 8)) & 0x3fff;
      }
      if (!bounded(width, height)) return false;
      frame = [width, height];
      image = true;
    } else if (type === "ICCP") {
      if (!extended || !iccFlag || icc || alpha || image || size === 0)
        return false;
      icc = true;
    } else if (type === "ALPH") {
      if (!extended || alpha || image || size === 0) return false;
      alpha = true;
    } else {
      return false;
    }
    offset = end;
  }
  return (
    image &&
    offset === bytes.length &&
    iccFlag === icc &&
    (!canvas || (canvas[0] === frame?.[0] && canvas[1] === frame?.[1]))
  );
}

function stripIcc(bytes: Uint8Array): Uint8Array {
  if (
    bytes[12] !== 0x56 ||
    bytes[13] !== 0x50 ||
    bytes[14] !== 0x38 ||
    bytes[15] !== 0x58 ||
    !(bytes[20] & 0x20)
  )
    return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  while (offset < bytes.length) {
    const size = view.getUint32(offset + 4, true);
    const length = 8 + size + (size & 1);
    if (
      bytes[offset] === 0x49 &&
      bytes[offset + 1] === 0x43 &&
      bytes[offset + 2] === 0x43 &&
      bytes[offset + 3] === 0x50
    ) {
      const clean = new Uint8Array(bytes.length - length);
      clean.set(bytes.subarray(0, offset));
      clean.set(bytes.subarray(offset + length), offset);
      new DataView(clean.buffer).setUint32(4, clean.length - 8, true);
      clean[20] &= ~0x20;
      return clean;
    }
    offset += length;
  }
  return bytes;
}

export function sanitizeAdvertisementImage(bytes: Uint8Array): Uint8Array | null {
  return validWebP(bytes) ? stripIcc(bytes) : null;
}

function adult(birthdate: string): boolean {
  const [y, m, d] = birthdate.split("-").map(Number);
  if (!y || !m || !d) return false;
  const today = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((part) => [part.type, Number(part.value)]),
  );
  return (
    today.year -
      y -
      Number(today.month < m || (today.month === m && today.day < d)) >=
    18
  );
}

export async function handlePortrait(
  request: Request,
  db: Database,
  viewerId: string | null,
): Promise<Response> {
  if (!viewerId) return error("Connecte-toi à PulseGay pour continuer.", 401);
  try {
    const query = (sql: string, ...values: (string | Uint8Array)[]) =>
      db.prepare(sql).bind(...values);
    const viewer = await query(
      "SELECT birthdate FROM members WHERE id=?",
      viewerId,
    ).first<{ birthdate: string }>();
    if (!viewer || !adult(viewer.birthdate))
      return error("PulseGay est réservé aux membres adultes inscrits.", 403);

    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id");
      if (!id || id.length > 256) return error("Portrait introuvable.", 404);
      const row = await query(
        `SELECT p.image FROM portraits p JOIN members m ON m.id=p.member_id
         WHERE p.member_id=?2 AND (p.member_id=?1 OR NOT EXISTS
           (SELECT 1 FROM blocks b WHERE (b.author_id=?1 AND b.target_id=?2)
             OR (b.author_id=?2 AND b.target_id=?1)))`,
        viewerId,
        id,
      ).first<{ image: Uint8Array | ArrayBuffer }>();
      if (!row) return error("Portrait introuvable.", 404);
      const bytes = Uint8Array.from(new Uint8Array(row.image));
      return new Response(bytes.buffer, {
        headers: { ...headers, "Content-Type": "image/webp" },
      });
    }

    if (request.method !== "PUT" && request.method !== "DELETE")
      return error("Méthode invalide.", 405);
    if (request.headers.get("Origin") !== new URL(request.url).origin)
      return error("Cette action doit être effectuée depuis le site PulseGay.", 403);
    if (request.method === "DELETE") {
      await query("DELETE FROM portraits WHERE member_id=?", viewerId).run();
      return Response.json({ ok: true }, { headers });
    }
    if (request.headers.get("Content-Type") !== "image/webp")
      return error("Seules les images WebP sont acceptées.", 415);
    const contentLength = Number(request.headers.get("Content-Length"));
    if (contentLength > MAX_BYTES)
      return error("Portrait trop volumineux.", 413);
    const reader = request.body?.getReader();
    if (!reader) return error("Portrait vide.", 422);
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) {
        await reader.cancel();
        return error("Portrait trop volumineux.", 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (!validWebP(bytes))
      return error("Image WebP invalide ou contenant des métadonnées.", 422);
    const clean = stripIcc(bytes);
    await query(
      `INSERT INTO portraits (member_id,image,updated_at) VALUES (?,?,?)
       ON CONFLICT(member_id) DO UPDATE SET image=excluded.image,updated_at=excluded.updated_at`,
      viewerId,
      clean,
      new Date().toISOString(),
    ).run();
    return Response.json(
      { ok: true, photo: `/api/portrait?id=${encodeURIComponent(viewerId)}` },
      { headers },
    );
  } catch (cause) {
    console.error(
      "PulseGay: échec de la requête portrait",
      cause instanceof Error ? cause.name : "Unknown",
    );
    return error("Portrait momentanément indisponible.", 500);
  }
}
