export const videoTypes = ["video/mp4", "video/quicktime", "video/webm"];
export const videoLimit = 15 * 1024 * 1024;

export function videoHeader(type: string, bytes: Uint8Array) {
  if (type === "video/webm") return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  const atom = String.fromCharCode(...bytes.slice(4, 8));
  return type === "video/mp4" ? atom === "ftyp"
    : type === "video/quicktime" && ["ftyp", "moov", "mdat", "wide", "free"].includes(atom);
}

export function privateMediaResponse(request: Request, source: ArrayBuffer | Uint8Array | number[], type: string, extra: Record<string, string>) {
  const view = source instanceof ArrayBuffer ? new Uint8Array(source) : Uint8Array.from(source);
  const headers = { ...extra, "Content-Type": type, "Content-Security-Policy": "sandbox", "Accept-Ranges": "bytes" };
  const raw = request.headers.get("range");
  if (!raw) return new Response(view.slice().buffer, { headers });
  const range = /^bytes=(\d*)-(\d*)$/.exec(raw);
  if (!range || !(range[1] || range[2])) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${view.length}` } });
  const start = range[1] ? Number(range[1]) : Math.max(0, view.length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(view.length - 1, Number(range[2])) : view.length - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end)
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${view.length}` } });
  return new Response(view.slice(start, end + 1).buffer, {
    status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${view.length}`, "Content-Length": String(end - start + 1) },
  });
}
