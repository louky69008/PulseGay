/** Validation MIME par magic bytes — jamais faire confiance à file.type client. */

export type SafeMediaKind = "image/webp" | "image/jpeg" | "image/png" | "video/mp4" | "audio/webm" | "audio/ogg";

const IMAGE_TYPES: SafeMediaKind[] = ["image/webp", "image/jpeg", "image/png"];
const VIDEO_TYPES: SafeMediaKind[] = ["video/mp4"];
const AUDIO_TYPES: SafeMediaKind[] = ["audio/webm", "audio/ogg"];

function ascii(bytes: Uint8Array, at: number, n: number) {
  return String.fromCharCode(...bytes.subarray(at, at + n));
}

export function sniffMediaType(bytes: Uint8Array): SafeMediaKind | null {
  if (bytes.length < 12) return null;
  // WebP: RIFF....WEBP
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  // PNG
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // MP4 / ISO BMFF: ....ftyp
  if (ascii(bytes, 4, 4) === "ftyp") return "video/mp4";
  // WebM / Matroska EBML
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return "audio/webm";
  }
  // Ogg
  if (ascii(bytes, 0, 4) === "OggS") return "audio/ogg";
  return null;
}

export function assertUploadType(
  bytes: Uint8Array,
  allowed: readonly SafeMediaKind[],
): { ok: true; contentType: SafeMediaKind } | { ok: false; error: string } {
  const sniffed = sniffMediaType(bytes);
  if (!sniffed || !allowed.includes(sniffed)) {
    return { ok: false, error: "Type de fichier non autorisé." };
  }
  return { ok: true, contentType: sniffed };
}

export const PROFILE_IMAGE_TYPES = IMAGE_TYPES;
export const PROFILE_VIDEO_TYPES = VIDEO_TYPES;
export const CHAT_IMAGE_TYPES = IMAGE_TYPES;
export const ALBUM_IMAGE_TYPES = IMAGE_TYPES;
export const VOICE_AUDIO_TYPES = AUDIO_TYPES;

export function mediaResponseHeaders(contentType: string, disposition: "inline" | "attachment" = "inline") {
  return {
    "Content-Type": contentType,
    "Content-Disposition": `${disposition}; filename="media"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
}
