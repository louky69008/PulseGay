"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Heart, MapPin, X } from "lucide-react";
import type { DiscoveryMember } from "../discovery";
import "./swipe-deck.css";

type SwipeDeckProps = {
  members: DiscoveryMember[];
  busy: boolean;
  vertical?: boolean;
  onLike: (member: DiscoveryMember) => Promise<boolean>;
};

const SWIPE_THRESHOLD = 48;
const MAX_OFFSET = 160;

export function SwipeDeck({ members, busy, vertical = false, onLike }: SwipeDeckProps) {
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const [activeId, setActiveId] = useState<string>();
  const [offset, setOffset] = useState(0);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const gesture = useRef<{ pointerId: number; x: number; y: number; memberId: string } | null>(null);
  const lock = useRef(false);
  const card = useRef<HTMLElement>(null);
  const eligible = (member: DiscoveryMember) => !member.liked && !seen.has(member.id);
  const member = members.find((candidate) => candidate.id === activeId && eligible(candidate)) ?? members.find(eligible);
  const blocked = busy || pending;
  useEffect(() => {
    setActiveId(member?.id);
    setOffset(0);
    gesture.current = null;
  }, [member?.id]);

  function finish(decision: "pass" | "like", keepCardFocus = false) {
    if (!member || blocked || lock.current) return;
    const candidate = member;
    const remember = () => setSeen((current) => new Set(current).add(candidate.id));
    if (decision === "pass") {
      remember();
      setStatus(`Profil de ${candidate.pseudo} passé.`);
      return;
    }
    lock.current = true;
    setPending(true);
    void (async () => {
      try {
        if (await onLike(candidate)) {
          remember();
          setStatus(`Tu aimes le profil de ${candidate.pseudo}.`);
        } else {
          setStatus("Le J’aime n’a pas été enregistré. Tu peux réessayer.");
        }
      } catch {
        setStatus("Le J’aime n’a pas été enregistré. Tu peux réessayer.");
      } finally {
        lock.current = false;
        setPending(false);
        if (keepCardFocus) card.current?.focus();
      }
    })();
  }

  function pointerDown(event: PointerEvent<HTMLElement>) {
    if (!member || blocked || lock.current || !event.isPrimary || event.button !== 0) return;
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, memberId: member.id };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    setOffset(vertical
      ? (Math.abs(dy) > Math.abs(dx) ? Math.max(-MAX_OFFSET, Math.min(0, dy)) : 0)
      : (Math.abs(dx) > Math.abs(dy) ? Math.min(MAX_OFFSET, Math.max(-MAX_OFFSET, dx)) : 0));
  }
  function pointerUp(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start || start.pointerId !== event.pointerId) return;
    gesture.current = null;
    setOffset(0);
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (member?.id !== start.memberId) return;
    if (vertical) {
      if (dy <= -SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) finish("pass");
      return;
    }
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
    finish(dx > 0 ? "like" : "pass");
  }
  function stopPointer() { gesture.current = null; setOffset(0); }
  const portrait = member?.photos?.find((photo) => !photo.is_video && photo.url)?.url ?? member?.photo;
  const direction = Math.abs(offset) >= SWIPE_THRESHOLD ? (offset > 0 ? "like" : "pass") : "";
  const portraitStyle = portrait ? {
    backgroundImage: `url(${JSON.stringify(portrait)})`,
    ...(member?.photoOffset ? { backgroundSize: "200% 300%", backgroundPosition: member.photoOffset } : {}),
  } : undefined;

  return (
    <section className="pg-swipe-deck" data-direction={vertical ? "vertical" : "horizontal"} aria-label={vertical ? "Défilement vertical" : "Swipe"}>
      <p className="pg-swipe-instructions" id="pg-swipe-instructions">{vertical
        ? "Glisse vers le haut pour voir le profil suivant. Pour aimer, appuie sur J’aime."
        : "Glisse à gauche pour passer, à droite pour aimer."}</p>
      {member ? (
        <>
          <article
            ref={card}
            className="pg-swipe-card"
            aria-label={`Profil de ${member.pseudo}`}
            aria-describedby="pg-swipe-instructions pg-swipe-keys"
            aria-busy={pending}
            tabIndex={0}
            data-dragging={offset !== 0}
            style={offset ? { transform: vertical ? `translateY(${offset}px)` : `translateX(${offset}px) rotate(${offset / 24}deg)` } : undefined}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={stopPointer}
            onLostPointerCapture={stopPointer}
            onKeyDown={(event) => {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
              if (vertical) {
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  if (!event.repeat) finish("pass", true);
                }
                return;
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                if (!event.repeat) finish(event.key === "ArrowLeft" ? "pass" : "like", true);
              }
            }}
          >
            <div className="pg-swipe-portrait" style={portraitStyle} aria-hidden="true">
              {!portrait && <span>{member.pseudo.slice(0, 1).toLocaleUpperCase("fr")}</span>}
            </div>
            {direction && <span className="pg-swipe-gesture-label" data-direction={direction} aria-hidden="true">{vertical ? "Profil suivant" : direction === "like" ? "J’aime" : "Passer"}</span>}
            <div className="pg-swipe-caption">
              <h3>{member.pseudo}{member.age != null ? `, ${member.age} ans` : ""}</h3>
              {member.city && <p><MapPin size={15} aria-hidden="true" />{member.city}</p>}
            </div>
          </article>
          <div className="pg-swipe-actions">
            <button type="button" disabled={blocked} onClick={() => finish("pass")}>
              {vertical ? <ArrowUp size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}
              {vertical ? "Profil suivant" : "Passer"}
            </button>
            <button type="button" disabled={blocked} onClick={() => finish("like")}>
              <Heart size={20} aria-hidden="true" /> {pending ? "Enregistrement…" : "J’aime"}
            </button>
          </div>
          <p className="pg-swipe-keys" id="pg-swipe-keys">{vertical ? <>Flèche haut au clavier pour passer.</>
            : <><ArrowLeft size={13} aria-hidden="true" /> et <ArrowRight size={13} aria-hidden="true" /> au clavier.</>}</p>
        </>
      ) : <p className="pg-swipe-empty">Tu as vu tous les profils disponibles pour le moment.</p>}
      <p className="pg-swipe-status" role="status">{status}</p>
    </section>
  );
}
