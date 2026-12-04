"use client";

import { Camera, MapPin, Plus } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import "./conversation-tools.css";
import { isVideo, mediaAccept, typedMedia } from "./conversation-demo-media";

export type ConversationPhoto = { id: string; url: string; received: boolean; contentType?: string };

export function ConversationTools({ children, photos, onPhoto, allowPhoto, open, onOpen, peer, onLocation, locationDisabled }: {
  children: ReactNode;
  photos: ConversationPhoto[];
  onPhoto?: (file: File, ephemeral: boolean) => void;
  allowPhoto?: boolean;
  open: "actions" | "photos" | "received" | null;
  onOpen: (panel: "actions" | "photos" | "received" | null) => void;
  peer?: string;
  onLocation?: () => void;
  locationDisabled?: boolean;
}) {
  const panelId = useId();
  const [ephemeral, setEphemeral] = useState(false);
  const shown = open === "received" ? photos.filter((photo) => photo.received) : photos;
  return <div className="conversation-tools" onKeyDown={(event) => {
    if (event.key === "Escape" && open) { event.stopPropagation(); onOpen(null); }
  }}>
    <button type="button" className="conversation-tool-icon" aria-label="Actions de la discussion"
      aria-expanded={open === "actions"} aria-controls={panelId} onClick={() => onOpen(open === "actions" ? null : "actions")}>
      <Plus size={19} aria-hidden="true" />
    </button>
    <button type="button" className="conversation-tool-icon" aria-label="Photos de la discussion"
      aria-expanded={open === "photos" || open === "received"} aria-controls={panelId}
      onClick={() => onOpen(open === "photos" || open === "received" ? null : "photos")}>
      <Camera size={19} aria-hidden="true" />
    </button>
    {onLocation && <button type="button" className="conversation-tool-icon" aria-label="Envoyer une localisation"
      disabled={locationDisabled} onClick={onLocation}><MapPin size={18} aria-hidden="true" /></button>}
    <div id={panelId} hidden={!open} className="conversation-tool-panel">
      {open === "actions" && <div role="group" aria-label="Actions de la discussion">{children}</div>}
      {(open === "photos" || open === "received") && <section aria-label="Galerie de la discussion">
        <strong>{open === "received" ? "Photos et vidéos reçues" : "Photos et vidéos échangées"}</strong>
        <button type="button" className="conversation-panel-close" aria-label="Fermer la galerie" onClick={() => onOpen(null)}>×</button>
        {!shown.length && <p>Aucune photo ni vidéo dans cette discussion pour l’instant.</p>}
        {!!shown.length && <ul className="conversation-photo-grid">{shown.map((photo, index) => <li key={photo.id}>
          <a href={photo.url} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir le fichier ${index + 1}`}>
            {isVideo(photo.contentType) ? <span className="conversation-video-thumbnail">▶ Vidéo</span>
              : <img src={photo.url} alt={photo.received && peer ? `Photo reçue de ${peer}` : "Photo échangée"} loading="lazy" />}
          </a>
        </li>)}</ul>}
        {onPhoto && open === "photos" && <div>
          <label><input type="checkbox" checked={ephemeral} onChange={(event) => setEphemeral(event.target.checked)} /> Envoi éphémère</label>
          <label className="conversation-photo-picker">
          {ephemeral ? "Envoyer une photo ou vidéo éphémère" : "Envoyer une photo ou vidéo"}
          <input type="file" accept={mediaAccept} disabled={!allowPhoto} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) onPhoto(typedMedia(file), ephemeral);
          }} />
          </label>
        </div>}
      </section>}
    </div>
  </div>;
}

export function useConversationPanel() {
  return useState<"actions" | "photos" | "received" | null>(null);
}


export function useConversationVisibility(key: string) {
  const name = "pulsegay:hidden-chat:" + key;
  const [cutoff, setCutoff] = useState<{ key: string; value: string }>({ key: "", value: "" });
  useEffect(() => {
    try { setCutoff({ key, value: key ? localStorage.getItem(name) ?? "" : "" }); }
    catch { setCutoff({ key, value: "" }); }
  }, [key, name]);
  const value = cutoff.key === key ? cutoff.value : "";
  function write(next: string) {
    if (!key) return;
    try {
      if (next) localStorage.setItem(name, next);
      else localStorage.removeItem(name);
    } catch {}
    setCutoff({ key, value: next });
  }
  return {
    visible: <T extends { created_at: string }>(messages: T[]): T[] =>
      value ? messages.filter((message) => message.created_at > value) : messages,
    hidden: !!value,
    hide: () => { if (window.confirm("Masquer les messages déjà échangés dans ce navigateur ? L’autre personne les garde.")) write(new Date().toISOString()); },
    restore: () => write(""),
  };
}
