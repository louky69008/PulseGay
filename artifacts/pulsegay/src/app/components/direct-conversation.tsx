"use client";

import { Mic, Square, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import "./direct-conversation.css";
import { demoChats, demoPhoto, isVideo } from "./conversation-demo-media";
import { ChatLocationLink, ConversationLocation, CurrentLocationCard, type ChatPoint } from "./conversation-location";
import { ConversationTools, useConversationPanel, useConversationVisibility } from "./conversation-tools";
import { PrivateProfileAlbums } from "./private-profile-albums";

type DirectMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  kind?: string;
  metadata?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  expiresAt?: number;
};

type DirectConversationProps = {
  peer: { id: string; pseudo: string };
  viewerId: string;
  preview: boolean;
  onClose: () => void;
  onSent: () => void;
  onReport: (messageId: string) => void;
  pinned: boolean;
  onPin: () => void;
  favorite: boolean;
  onFavorite: () => void;
  onBlock: () => Promise<void>;
  onReportMember: () => void;
};

const POLL_DELAY = 4000;
const TEXT_LIMIT = 2000;
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function tabVisible() {
  return document.visibilityState !== "hidden";
}

async function responseError(response: Response, fallback: string) {
  const result = await response.json().catch(() => null);
  return typeof result?.error === "string" && result.error
    ? result.error
    : fallback;
}

export function DirectConversation({
  peer,
  viewerId,
  preview,
  onClose,
  onSent,
  onReport,
  pinned, onPin, favorite, onFavorite, onBlock, onReportMember,
}: DirectConversationProps) {
  const [panel, setPanel] = useConversationPanel();
  const [locationOpen, setLocationOpen] = useState(false);
  const [currentLocationOpen, setCurrentLocationOpen] = useState(false);
  const openLocation = () => { setPanel(null); setLocationOpen(true); };
  const visibility = useConversationVisibility((preview ? "demo" : viewerId) + ":direct:" + peer.id);
  const titleId = useId();
  const descriptionId = useId();
  const draftId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const backdropClick = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const stayAtEnd = useRef(true);
  const refresh = useRef<(() => void) | null>(null);
  const sending = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>(() =>
    preview
      ? [
          {
            id: "preview-welcome",
            sender_id: peer.id,
            body: "Salut ! Ceci est un message de démonstration.",
            created_at: new Date().toISOString(),
          },
          ...(demoChats.get("direct:" + peer.id) ?? []),
        ]
      : [],
  );
  const [canSendText, setCanSendText] = useState(preview);
  const [loading, setLoading] = useState(!preview);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [demoNotice, setDemoNotice] = useState("");
  const [, refreshClock] = useState(0);
  useEffect(() => {
    const next = messages.map((m) => m.expiresAt ?? 0).filter((expiry) => expiry > Date.now());
    if (!next.length) return;
    const timers = next.map((expiry) => window.setTimeout(() => refreshClock((i) => i + 1), expiry - Date.now() + 10));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [messages]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [canVoice, setCanVoice] = useState(preview);
  const [recording, setRecording] = useState(false);
  const record = useRef<MediaRecorder | null>(null);
  const mounted = useRef(false);
  const mediaBusy = useRef(false);
  const [sendingMedia, setSendingMedia] = useState(false);

  useEffect(() => {
    mounted.current = true;
    const element = dialog.current;
    if (!element) return;
    const previousFocus = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!element.open) element.showModal();
    closeButton.current?.focus({ preventScroll: true });

    return () => {
      mounted.current = false;
      const active = record.current;
      record.current = null;
      if (active) {
        active.onstop = null;
        if (active.state !== "inactive") active.stop();
        active.stream.getTracks().forEach((track) => track.stop());
      }
      sending.current?.abort();
      sending.current = null;
      if (element.open) element.close();
      document.body.style.overflow = oldOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    if (preview) return;
    let active = true;
    let request: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let refreshRequested = false;

    function clearTimer() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    }

    async function readMessages() {
      if (!active || !tabVisible()) return;
      clearTimer();
      if (request) {
        refreshRequested = true;
        return;
      }

      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch(
          `/api/pulse?direct=${encodeURIComponent(peer.id)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!response.ok) {
          throw new Error(
            await responseError(
              response,
              "Impossible de charger la discussion.",
            ),
          );
        }
        const data = (await response.json()) as {
          messages: DirectMessage[];
          canSendText: boolean;
          canSendVoice?: boolean;
        };
        if (!active) return;
        if (
          !Array.isArray(data.messages) ||
          typeof data.canSendText !== "boolean"
        ) {
          throw new Error("Impossible de charger la discussion.");
        }
        setMessages(data.messages);
        setCanSendText(data.canSendText);
        setCanVoice(Boolean(data.canSendVoice));
        setLoadError("");
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "Impossible de charger la discussion.",
        );
        setCanSendText(false);
        setCanVoice(false);
      } finally {
        request = null;
        if (active) {
          setLoading(false);
          if (tabVisible()) {
            timer = setTimeout(
              () => void readMessages(),
              refreshRequested ? 0 : POLL_DELAY,
            );
          }
          refreshRequested = false;
        }
      }
    }

    function onVisibilityChange() {
      if (!tabVisible()) clearTimer();
      else void readMessages();
    }

    refresh.current = () => void readMessages();
    document.addEventListener("visibilitychange", onVisibilityChange);
    void readMessages();
    return () => {
      active = false;
      refresh.current = null;
      clearTimer();
      request?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [peer.id, preview]);

  useEffect(() => {
    if (stayAtEnd.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!canSendText || !body || body.length > TEXT_LIMIT || sending.current)
      return;
    setSendError("");
    stayAtEnd.current = true;

    if (preview) {
      setMessages((old) => [
        ...old,
        {
          id: `preview-message-${old.length}`,
          sender_id: viewerId,
          body,
          created_at: new Date().toISOString(),
        },
      ]);
      setDraft("");
      return;
    }

    const controller = new AbortController();
    sending.current = controller;
    setBusy(true);
    try {
      const response = await fetch("/api/pulse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "send-direct", id: peer.id, body }),
        signal: controller.signal,
      });
      if (!response.ok) {
        if ([403, 404, 409].includes(response.status)) refresh.current?.();
        throw new Error(
          await responseError(response, "Le message n’a pas pu être envoyé."),
        );
      }
      if (!controller.signal.aborted) {
        setDraft("");
        refresh.current?.();
        onSent();
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setSendError(
          error instanceof Error
            ? error.message
            : "Le message n’a pas pu être envoyé.",
        );
      }
    } finally {
      if (sending.current === controller) {
        sending.current = null;
        setBusy(false);
      }
    }
  }

  async function uploadMedia(file: Blob, label: string, ephemeral?: boolean) {
    if (mediaBusy.current || loadError) return;
    if (preview) {
      try {
        if (!(file instanceof File)) throw Error("Choisis une photo.");
        const photo = demoPhoto("direct:" + peer.id, viewerId, file, ephemeral === true);
        stayAtEnd.current = true;
        setMessages((old) => [...old, photo]);
        setDemoNotice("Fichier ajouté à cette discussion de démo. Aucun envoi réel.");
        setSendError("");
      } catch (error) {
        setSendError(error instanceof Error ? error.message : "Photo indisponible.");
      }
      return;
    }
    mediaBusy.current = true;
    setSendingMedia(true);
    setSendError("");
    try {
      const form = new FormData();
      form.append("file", file, label);
      if (ephemeral === false) form.append("photo_mode", "conversation");
      const response = await fetch(`/api/pulse?direct-upload=${encodeURIComponent(peer.id)}`, { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response, "Le fichier n’a pas pu être envoyé."));
      if (mounted.current) {
        setPanel(null);
        stayAtEnd.current = true;
        refresh.current?.();
        onSent();
      }
    } catch (error) {
      if (mounted.current) setSendError(error instanceof Error ? error.message : "Le fichier n’a pas pu être envoyé.");
    } finally { mediaBusy.current = false; if (mounted.current) setSendingMedia(false); }
  }

  async function toggleVoice() {
    if (record.current) {
      if (record.current.state !== "inactive") record.current.stop();
      setRecording(false);
      return;
    }
    if (preview) { setSendError("Aperçu : aucun message vocal n’est envoyé."); return; }
    if (!canVoice || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return;
    if (mediaBusy.current) return;
    mediaBusy.current = true;
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      media.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      media.onstop = () => {
        media.stream.getTracks().forEach((track) => track.stop());
        record.current = null;
        if (!mounted.current) return;
        setRecording(false);
        const type = media.mimeType || chunks[0]?.type || "audio/webm";
        const file = new Blob(chunks, { type });
        if (file.size) void uploadMedia(file, type.includes("mp4") ? "vocal.m4a" : "vocal.webm");
      };
      media.start();
      record.current = media;
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (mounted.current) setSendError("Microphone refusé ou indisponible.");
    } finally { mediaBusy.current = false; }
  }

  async function sendPosition(point: ChatPoint) {
    if (!canSendText) return false;
    if (preview) {
      setMessages((old) => [...old, { id: crypto.randomUUID(), sender_id: viewerId,
        body: "Position approximative (exemple)", created_at: new Date().toISOString(),
        kind: "position", metadata: JSON.stringify(point) }]);
      return true;
    }
    const response = await fetch("/api/pulse", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "send-direct", id: peer.id, kind: "position", metadata: point }),
    });
    if (!response.ok) return false;
    if (mounted.current) { stayAtEnd.current = true; refresh.current?.(); onSent(); }
    return true;
  }

  const visibleMessages = visibility.visible(messages).map((message) =>
    message.expiresAt && message.expiresAt <= Date.now() ? { ...message, mediaUrl: null } : message);
  return (
    <dialog
      className="modal-card direct-conversation"
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        backdropClick.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (!locationOpen && backdropClick.current && event.target === event.currentTarget)
          onClose();
      }}
    >
      <div className="direct-conversation-inner">
        <header className="direct-conversation-head">
          <div>
            <p className="direct-conversation-eyebrow">Discussion privée</p>
            <h2 id={titleId}>Discussion avec {peer.pseudo}</h2>
            <p id={descriptionId}>
              {preview
                ? "Mode concepteur : aucun message réel n’est envoyé."
                : "Tu peux lui écrire sans attendre de match."}
            </p>
          </div>
          <button
            className="direct-conversation-close"
            type="button"
            ref={closeButton}
            aria-label="Fermer la discussion"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div
          className="direct-conversation-log"
          ref={log}
          role="log"
          aria-label="Messages de cette discussion"
          tabIndex={0}
          onScroll={(event) => {
            const element = event.currentTarget;
            stayAtEnd.current =
              element.scrollHeight - element.scrollTop - element.clientHeight <
              60;
          }}
        >
          {!visibleMessages.length && !loadError && (
            <p className="direct-conversation-empty">
              {loading
                ? "Chargement de la discussion…"
                : "Pas encore de message. À toi de dire bonjour !"}
            </p>
          )}
          {visibleMessages.map((message) => {
            const mine = message.sender_id === viewerId;
            const date = new Date(message.created_at);
            return (
              <article
                key={message.id}
                className={`direct-conversation-message ${mine ? "is-mine" : ""}`}
              >
                <p className="direct-conversation-meta">
                  <strong>{mine ? "Toi" : peer.pseudo}</strong>
                  {Number.isFinite(date.getTime()) && (
                    <time dateTime={message.created_at}>
                      {dateFormat.format(date)}
                    </time>
                  )}
                </p>
                {message.kind === "photo" && message.mediaUrl && isVideo(message.mediaType ?? undefined) ? (
                  <video controls playsInline preload="metadata" className="direct-shared-photo" src={message.mediaUrl} aria-label="Vidéo échangée" />
                ) : message.kind === "photo" && message.mediaUrl ? (
                  <a href={message.mediaUrl} target="_blank" rel="noopener noreferrer">
                    <img className="direct-shared-photo" src={message.mediaUrl} alt={message.body} loading="lazy" />
                  </a>
                ) : message.kind === "voice" && message.mediaUrl ? (
                  <audio controls preload="none" src={message.mediaUrl} aria-label="Message vocal" />
                ) : message.kind === "position" && message.metadata ? (
                  <ChatLocationLink metadata={message.metadata} />
                ) : <p className="direct-conversation-text">{message.kind === "photo" ? (isVideo(message.mediaType ?? undefined) ? "Vidéo expirée" : "Photo expirée") : message.body}</p>}
                {!mine && !preview && (
                  <button
                    className="direct-conversation-report"
                    type="button"
                    onClick={() => onReport(message.id)}
                  >
                    Signaler
                    <span className="sr-only">
                      {" "}
                      le message de {peer.pseudo}
                    </span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
        {loadError && (
          <p className="direct-conversation-error" role="status">
            {loadError}{" "}
            <button type="button" onClick={() => refresh.current?.()}>
              Réessayer
            </button>
          </p>
        )}
        {currentLocationOpen && <CurrentLocationCard preview={preview} onClose={() => setCurrentLocationOpen(false)} onSend={sendPosition} />}
        <form
          className="direct-conversation-form"
          onSubmit={(event) => void send(event)}
        >
          <label htmlFor={draftId}>Ton message</label>
          <div className="conversation-compose-row">
            <ConversationTools open={panel} onOpen={setPanel} photos={visibleMessages.flatMap((message) => message.kind === "photo" && message.mediaUrl
              ? [{ id: message.id, url: message.mediaUrl, received: message.sender_id !== viewerId, contentType: message.mediaType ?? undefined }] : [])}
              peer={peer.pseudo} onLocation={() => { setPanel(null); setCurrentLocationOpen((value) => !value); }} locationDisabled={!canSendText} onPhoto={(file, ephemeral) => void uploadMedia(file, file.name, ephemeral)} allowPhoto={!sendingMedia && !loading && !loadError}>
              <button type="button" onClick={onPin}>{pinned ? "Désépingler la discussion" : "Épingler la discussion"}</button>
              <button type="button" onClick={onFavorite}>{favorite ? "Retirer des favoris" : "Ajouter aux favoris"}</button>
              <button type="button" disabled={!canSendText} onClick={openLocation}>Envoyer ma position</button>
              <PrivateProfileAlbums peer={peer} preview={preview} />
              <button type="button" onClick={() => setPanel("received")}>Photos reçues</button>
              <button type="button" onClick={visibility.hidden ? visibility.restore : visibility.hide}>
                {visibility.hidden ? "Réafficher les messages masqués" : "Masquer les messages pour moi"}
              </button>
              <button className="conversation-danger" type="button" onClick={() => void onBlock()}>Bloquer ce membre</button>
              <button className="conversation-danger" type="button" onClick={onReportMember}>Signaler ce membre</button>
            </ConversationTools>
            <textarea
              id={draftId}
              rows={1}
              enterKeyHint="send"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              required
              maxLength={TEXT_LIMIT}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Écris ton message…"
              disabled={loading || !!loadError || !canSendText}
              readOnly={busy}
            />
            <button type="button" className="conversation-tool-icon" disabled={!canVoice || sendingMedia}
              aria-label={recording ? "Arrêter l’enregistrement" : "Enregistrer un message vocal"} onClick={() => void toggleVoice()}>
              {recording ? <Square size={17} aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
            </button>
            <button
              type="submit"
              className="sr-only"
              tabIndex={-1}
              disabled={!canSendText || busy || !draft.trim()}
            >
              {busy ? "Envoi…" : "Envoyer"}
            </button>
          </div>
          {demoNotice && <p className="direct-conversation-note" role="status">{demoNotice}</p>}
          {sendError && (
            <p className="direct-conversation-error" role="alert">
              {sendError}
            </p>
          )}
          {!loading && !loadError && !canSendText && (
            <p className="direct-conversation-note" role="status">
              Tu ne peux pas envoyer d’autre message pour l’instant.
            </p>
          )}
        </form>
      </div>
      {locationOpen && <ConversationLocation preview={preview} onClose={() => setLocationOpen(false)} onSend={sendPosition} />}
    </dialog>
  );
}
