"use client";
import { useEffect, useRef, useState } from "react";
import "./private-profile-albums.css";
import { demoAlbums, demoImage, isVideo, mediaAccept, typedMedia } from "./conversation-demo-media";

type Photo = { id: string; url: string; contentType?: string };
type Person = { id: string; pseudo: string };
type Album = { id: string; title: string; photos: Photo[] };
type AlbumData = {
  entitled: boolean;
  canShare: boolean;
  owned: (Album & { grants: Person[] })[];
  received: (Album & { owner: string })[];
};
const api = "/api/private-profile-albums";
const endpoint = (params: Record<string, string>) => api + "?" + new URLSearchParams(params);
async function request(path: string, init?: RequestInit): Promise<AlbumData> {
  const response = await fetch(path, { ...init, cache: "no-store" });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "Les albums privés sont momentanément indisponibles.");
  return result;
}
const post = (body: object): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

async function albumPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size > 18_000_000) {
    throw new Error("Choisis un fichier image de 18 Mo maximum.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("La photo n’a pas pu être préparée.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.83, 0.7, 0.55, 0.4]) {
      const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (photo?.type === "image/webp" && photo.size <= 300_000) return photo;
    }
    // A source WebP may be uploaded when the browser lacks a WebP encoder; the server validates metadata and dimensions.
    if (file.type === "image/webp" && file.size <= 300_000) return file;
    throw new Error("Choisis une image plus petite ou une photo WebP.");
  } finally { bitmap.close(); }
}

function AlbumPhotos({ album, remove, busy }: { album: Album; remove?: (photo: Photo) => void; busy?: boolean }) {
  if (!album.photos.length) return <p>Aucune photo dans cet album.</p>;
  return <ul className="private-album-photo-grid">
    {album.photos.map((photo, index) => <li key={photo.id}>
      {isVideo(photo.contentType) ? <video src={photo.url} controls playsInline preload="metadata" aria-label={`Vidéo ${index + 1}`} />
        : <a href={photo.url} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir la photo ${index + 1}`}>
          <img src={photo.url} alt={`Photo ${index + 1}`} loading="lazy" decoding="async" />
        </a>}
      {remove && <button className="simple-button" type="button" disabled={busy} onClick={() => remove(photo)} aria-label={`Supprimer la photo ${index + 1}`}>Supprimer</button>}
    </li>)}
  </ul>;
}

export function PrivateProfileAlbums({ peer, preview = false, id }: { peer?: Person; preview?: boolean; id?: string }) {
  const [open, setOpen] = useState(false);
  return <details id={id} className="private-profile-albums" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{peer ? "Albums privés et partages" : "Mes albums privés"}</summary>
    {open && (preview
      ? <DemoAlbumPanel peer={peer} />
      : <AlbumPanel key={peer?.id ?? "library"} peer={peer} />)}
  </details>;
}

function DemoAlbumPanel({ peer }: { peer?: Person }) {
  const [, redraw] = useState(0);
  const [title, setTitle] = useState("");
  const [notice, setNotice] = useState("");
  const [shared, setShared] = useState<string[]>([]);
  return <div className="private-album-panel">
    <p>Démo : les photos restent dans cet onglet. Aucun fichier n’est envoyé.</p>
    {!peer && <div>
      <label>Nom du nouvel album <input value={title} maxLength={70} onChange={(event) => setTitle(event.target.value)} /></label>
      <button className="simple-button" type="button" disabled={!title.trim()} onClick={() => {
        demoAlbums.push({ id: crypto.randomUUID(), title: title.trim(), photos: [] });
        setTitle(""); redraw((n) => n + 1);
      }}>Créer l’album</button>
    </div>}
    {!demoAlbums.length && <p>Crée d’abord un album dans Mon profil → Mes albums privés.</p>}
    {demoAlbums.map((album) => <section key={album.id}>
      <h4>{album.title}</h4>
      {!peer && <>
        <AlbumPhotos album={album} />
        <label>Ajouter une photo ou vidéo <input type="file" accept={mediaAccept} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          try {
            const media = typedMedia(file);
            album.photos.push({ id: crypto.randomUUID(), url: demoImage(media), contentType: media.type });
            redraw((n) => n + 1);
            setNotice("Photo ajoutée à cet album de démo.");
          } catch (error) { setNotice(error instanceof Error ? error.message : "Photo indisponible."); }
        }} /></label>
      </>}
      {peer && <button className="simple-button" type="button"
        onClick={() => setShared((old) => old.includes(album.id) ? old.filter((id) => id !== album.id) : [...old, album.id])}>
        {shared.includes(album.id) ? "Retirer l’accès de démo" : "Simuler le partage avec " + peer.pseudo}
      </button>}
    </section>)}
    {notice && <p role="status">{notice}</p>}
  </div>;
}

function AlbumPanel({ peer }: { peer?: Person }) {
  const [data, setData] = useState<AlbumData | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const active = useRef(false);
  const actionBusy = useRef(false);
  const peerId = peer?.id;
  const path = peerId ? endpoint({ peer: peerId }) : api;

  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    void request(path, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setData(result);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Impossible de charger les albums.");
    });
    return () => { controller.abort(); active.current = false; };
  }, [path]);

  async function perform(action: () => Promise<unknown>, message: string, after?: () => void) {
    if (actionBusy.current) return;
    actionBusy.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      const next = await request(path);
      if (active.current) { setData(next); setNotice(message); after?.(); }
    } catch (failure) {
      if (active.current) setError(failure instanceof Error ? failure.message : "L’action n’a pas pu être enregistrée.");
    } finally { actionBusy.current = false; if (active.current) setBusy(false); }
  }
  const change = (album: string, body: object) => request(endpoint({ album }), post(body));

  return <div className="private-album-panel">
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!data && !error && <p role="status">Chargement des albums…</p>}
    {data && <>
      {!data.entitled && <p>Créer et partager un album privé est réservé aux formules Essentiel et Libre.</p>}
      {peer && !data.canShare && <p>Le partage n’est pas disponible pour cette discussion.</p>}
      {peer ? <>
        {data.canShare && <>
          <h4>Mes albums à partager</h4>
          {!data.owned.length && <p>Crée d’abord un album depuis « Mon profil ».</p>}
          <ul className="private-album-list">
            {data.owned.map((album) => {
              const granted = album.grants.some(({ id }) => id === peer.id);
              return <li key={album.id}>
                <span>{album.title}</span>
                <button className="simple-button" type="button" disabled={busy} onClick={() => {
                  if (!granted && !window.confirm(`Donner à ${peer.pseudo} accès à toutes les photos de « ${album.title} » ?`)) return;
                  void perform(() => change(album.id, { action: granted ? "revoke" : "grant", recipient: peer.id }),
                    granted ? "Accès retiré." : "Accès partagé.");
                }}>{granted ? "Retirer l’accès" : "Donner accès"}</button>
              </li>;
            })}
          </ul>
        </>}
      </> : <>
        <p>Seules les personnes à qui tu donnes accès depuis une discussion peuvent ouvrir tes albums. Elles pourront aussi voir les nouvelles photos tant que leur accès est actif.</p>
        {data.entitled && data.owned.length < 8 && <form onSubmit={(event) => {
          event.preventDefault();
          void perform(() => request(api, post({ action: "createAlbum", title })), "Album créé.", () => setTitle(""));
        }}>
          <label className="field">Nom du nouvel album<input required maxLength={60} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <button className="simple-button" type="submit" disabled={busy || !title.trim()}>Créer l’album</button>
        </form>}
        {data.owned.map((album) => <details className="private-album-item" key={album.id}>
          <summary>{album.title} <small>({album.photos.length}/12)</small></summary>
          {editing?.id === album.id ? <form onSubmit={(event) => {
            event.preventDefault();
            void perform(() => change(album.id, { action: "renameAlbum", title: editing.title }), "Album renommé.", () => setEditing(null));
          }}>
            <label className="field">Nom de l’album<input required maxLength={60} value={editing.title} onChange={(event) => setEditing({ id: album.id, title: event.target.value })} /></label>
            <button type="submit" className="simple-button" disabled={busy || !editing.title.trim()}>Enregistrer</button>
            <button type="button" className="simple-button" onClick={() => setEditing(null)}>Annuler</button>
          </form> : <button type="button" className="simple-button" disabled={busy} onClick={() => setEditing({ id: album.id, title: album.title })}>Renommer</button>}
          <AlbumPhotos album={album} busy={busy} remove={(photo) => {
            if (window.confirm("Supprimer cette photo privée ?")) void perform(
              () => change(album.id, { action: "deletePhoto", photoId: photo.id }), "Photo supprimée.");
          }} />
          {data.entitled && album.photos.length < 12 && <label className="field">Ajouter une photo ou vidéo privée
            <input type="file" accept={mediaAccept} disabled={busy} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void perform(async () => request(endpoint({ album: album.id }), {
                method: "PUT", ...(isVideo(typedMedia(file).type)
                  ? { headers: { "Content-Type": typedMedia(file).type }, body: typedMedia(file) }
                  : { headers: { "Content-Type": "image/webp" }, body: await albumPhoto(file) }),
              }), "Photo ajoutée.");
            }} />
          </label>}
          <h4>Accès accordés</h4>
          {!album.grants.length && <p>Aucun accès accordé.</p>}
          <ul className="private-album-list">{album.grants.map((person) => <li key={person.id}>
            <span>{person.pseudo}</span>
            <button className="simple-button" type="button" disabled={busy} onClick={() => void perform(
              () => change(album.id, { action: "revoke", recipient: person.id }), "Accès retiré.")}>Retirer l’accès</button>
          </li>)}</ul>
          <button className="simple-button" type="button" disabled={busy} onClick={() => {
            if (window.confirm(`Supprimer l’album « ${album.title} », ses photos et ses partages ?`)) {
              void perform(() => change(album.id, { action: "deleteAlbum" }), "Album supprimé.");
            }
          }}>Supprimer l’album</button>
        </details>)}
      </>}
      <h4>{peer ? `Albums partagés par ${peer.pseudo}` : "Albums reçus"}</h4>
      {!data.received.length && <p>Aucun album partagé.</p>}
      {data.received.map((album) => <details className="private-album-item" key={album.id}>
        <summary>{album.title}{!peer && ` · ${album.owner}`}</summary>
        <AlbumPhotos album={album} />
      </details>)}
    </>}
  </div>;
}
