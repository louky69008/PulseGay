"use client";

import { useEffect, useState } from "react";

const KEY = "pulsegay-install-hint";

export function InstallHint() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (!window.localStorage.getItem(KEY)) setOpen(true);
      } catch {
        setOpen(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open) return null;

  function close() {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // Le bandeau se ferme au moins pour cette visite.
    }
    setOpen(false);
  }

  return (
    <aside className="payment-notice" role="note">
      <strong>Ajoute PulseGay à ton écran d’accueil.</strong>
      <p>
        iPhone : Safari, Partager, puis « Sur l’écran d’accueil ». Android :
        Chrome, menu ⋮, puis « Ajouter à l’écran d’accueil ». Les notifications
        de messages ne sont pas encore activées : ouvre l’application pour voir
        les nouveautés.
      </p>
      <button type="button" onClick={close}>
        J’ai compris
      </button>
    </aside>
  );
}
