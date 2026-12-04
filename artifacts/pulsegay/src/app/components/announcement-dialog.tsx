"use client";

import { useEffect, useId, useRef, type ReactNode, type KeyboardEvent } from "react";
import Link from "@/lib/navigation";
import { ArrowUpRight, CalendarDays, Gift, Heart, Info, PartyPopper, Smartphone, Sparkles, X } from "lucide-react";
import { announcementActionPath, type Announcement } from "../../lib/announcements";

const icons = { installation: Smartphone, promotion: Gift, event: CalendarDays, birthday: PartyPopper, update: Sparkles, information: Info };
type Props = { announcement: Announcement; onDismiss: () => void; children?: ReactNode };

export function AnnouncementDialog({ announcement, onDismiss, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dismissed = useRef(false);
  const backdropPointer = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const Icon = icons[announcement.kind];
  const actionPath = announcement.action ? announcementActionPath(announcement.action.href) : null;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    const padding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    if (!element.open) element.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (element.open) element.close();
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = padding;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  function dismiss() {
    if (dismissed.current) return;
    dismissed.current = true;
    onDismiss();
  }
  function outside(event: { clientX: number; clientY: number }) {
    const r = dialog.current?.getBoundingClientRect();
    return r ? event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom : false;
  }

  function keepFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") { event.preventDefault(); dismiss(); return; }
    if (event.key !== "Tab") return;
    const elements = dialog.current?.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']");
    if (!elements?.length) return;
    const first = elements[0], last = elements[elements.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }

  return (
    <dialog ref={dialog} className="pulse-announcement" aria-labelledby={titleId} aria-describedby={descriptionId}
      onKeyDown={keepFocus}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onPointerDown={(event) => { backdropPointer.current = event.target === event.currentTarget && outside(event); }}
      onClick={(event) => { if (backdropPointer.current && event.target === event.currentTarget && outside(event)) dismiss(); }}>
      <div className="pulse-announcement-card">
        <div className="pulse-announcement-topline">
          <span className="pulse-announcement-brand"><Heart size={13} fill="currentColor" aria-hidden="true" /> PulseGay <span>LE PULSE DU MOMENT</span></span>
          <button ref={closeButton} className="pulse-announcement-close" type="button" onClick={dismiss} aria-label="Fermer cette information"><X size={19} aria-hidden="true" /></button>
        </div>
        <div className="pulse-announcement-art" aria-hidden="true">
          <span className="pulse-announcement-orbit orbit-one" /><span className="pulse-announcement-orbit orbit-two" />
          <span className="pulse-announcement-spark spark-one">✦</span><span className="pulse-announcement-spark spark-two">✧</span>
          <span className="pulse-announcement-emblem"><Icon size={43} strokeWidth={1.5} /><span className="pulse-announcement-heart"><Heart size={13} fill="currentColor" /></span></span>
          <span className="pulse-announcement-art-label"><span /> Meet. Chill. Belong.</span>
        </div>
        <div className="pulse-announcement-copy">
          <p className="pulse-announcement-eyebrow">{announcement.eyebrow}</p>
          <h2 id={titleId}>{announcement.title}{announcement.accent && <span>{announcement.accent}</span>}</h2>
          <p id={descriptionId} className="pulse-announcement-description">{announcement.description}</p>
        </div>
        {children}
        {announcement.details && <div className="pulse-announcement-details">{announcement.details.map((detail) => <div key={detail.title}><strong>{detail.title}</strong><p>{detail.body}</p></div>)}</div>}
        <div className="pulse-announcement-actions">
          {announcement.action && actionPath
            ? <Link className="pulse-announcement-primary" href={actionPath} onClick={dismiss}>{announcement.action.label}<ArrowUpRight size={17} aria-hidden="true" /></Link>
            : <button className="pulse-announcement-primary" type="button" onClick={dismiss}>C’est noté, je découvre<ArrowUpRight size={17} aria-hidden="true" /></button>}
          <button className="pulse-announcement-later" type="button" onClick={dismiss}>Plus tard</button>
        </div>
        <p className="pulse-announcement-footer"><span /> {announcement.kind === "installation"
          ? "Juste une info. Aucune installation obligatoire."
          : "Une info à partager. Tu peux fermer ce message à tout moment."}</p>
      </div>
    </dialog>
  );
}
