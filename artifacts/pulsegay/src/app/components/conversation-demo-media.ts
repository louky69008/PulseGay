type DemoAlbum = { id: string; title: string; photos: { id: string; url: string; contentType?: string }[] };
type DemoMessage = { id: string; sender_id: string; body: string; kind: "photo" | "voice"; created_at: string; mediaUrl: string; mediaType?: string; expiresAt?: number };

export const demoChats = new Map<string, DemoMessage[]>();
export const demoAlbums: DemoAlbum[] = [];

export const mediaAccept = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm";
export const isVideo = (type: string | undefined) => ["video/mp4", "video/quicktime", "video/webm"].includes(type ?? "");
export function typedMedia(file: File) {
  const match = /\.(mp4|mov|webm)$/i.exec(file.name);
  const known: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
  return match && !isVideo(file.type) ? new File([file], file.name, { type: known[match[1].toLowerCase()] }) : file;
}

export function demoImage(file: File) {
  const video = isVideo(file.type);
  if ((!video && !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type))
      || file.size > (video ? 15 : 5) * 1024 * 1024 || !file.size)
    throw Error("Choisis une image de 5 Mo ou une vidéo MP4, MOV ou WebM de 15 Mo maximum.");
  return URL.createObjectURL(file);
}

export function demoPhoto(peer: string, sender: string, file: File, ephemeral: boolean) {
  file = typedMedia(file);
  const label = isVideo(file.type) ? "Vidéo" : "Photo";
  const item: DemoMessage = { id: crypto.randomUUID(), sender_id: sender,
    body: label + (ephemeral ? " éphémère de démo" : " de démo"), mediaType: file.type,
    kind: "photo", created_at: new Date().toISOString(), mediaUrl: demoImage(file) };
  if (ephemeral) {
    item.expiresAt = Date.now() + 10_000;
    window.setTimeout(() => URL.revokeObjectURL(item.mediaUrl), 10_000);
  }
  demoChats.set(peer, [...(demoChats.get(peer) ?? []), item]);
  return item;
}
