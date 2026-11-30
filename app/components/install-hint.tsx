"use client";

import { useEffect, useRef, useState } from "react";
import { ANNOUNCEMENTS, ANNOUNCEMENT_STORAGE_KEY, announcementKey, readDismissedAnnouncements, selectAnnouncement, type Announcement } from "../../lib/announcements";
import { AnnouncementDialog } from "./announcement-dialog";
import { InstallationInstructions } from "./installation-instructions";
import "./announcements.css";

export function InstallHint() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const shown = useRef(false);

  useEffect(() => {
    let cancelled = false;
    function show() {
      if (cancelled || shown.current || document.visibilityState !== "visible") return;
      // Ne pas recouvrir un formulaire de connexion ni une boîte de dialogue déjà ouverte.
      if (window.location.pathname !== "/" || document.querySelector("dialog[open]")) return;
      if (document.activeElement?.matches("input,textarea,select,[contenteditable=true]")) return;
      let dismissed: string[] = [];
      try { dismissed = readDismissedAnnouncements(window.localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY)); } catch { /* Stockage optionnel. */ }
      const installed = window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const next = selectAnnouncement(ANNOUNCEMENTS, dismissed, { installed });
      if (next) { shown.current = true; setAnnouncement(next); }
    }
    const timer = window.setTimeout(show, 8000);
    function reopen() {
      if (cancelled || document.querySelector("dialog[open]")) return;
      // Raccourci volontaire réservé à la boucle locale pour revoir le design.
      if (!["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return;
      if (window.location.hash === "#apercu-annonce") {
        const next = selectAnnouncement(ANNOUNCEMENTS, []);
        if (next) { shown.current = true; setAnnouncement(next); }
      }
    }
    const preview = window.setTimeout(reopen, 0);
    window.addEventListener("hashchange", reopen);
    document.addEventListener("visibilitychange", show);
    return () => {
      cancelled = true;
      window.clearTimeout(timer); window.clearTimeout(preview);
      window.removeEventListener("hashchange", reopen);
      document.removeEventListener("visibilitychange", show);
    };
  }, []);

  function close() {
    if (announcement) {
      try {
        const dismissed = readDismissedAnnouncements(window.localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY));
        window.localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify([...new Set([...dismissed, announcementKey(announcement)])].slice(-100)));
      } catch { /* La fermeture reste possible sans stockage. */ }
    }
    setAnnouncement(null);
  }

  if (!announcement) return null;
  return <AnnouncementDialog key={announcementKey(announcement)} announcement={announcement} onDismiss={close}>
    {announcement.kind === "installation" && <InstallationInstructions />}
  </AnnouncementDialog>;
}
