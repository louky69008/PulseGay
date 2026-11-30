"use client";

import { useEffect, useState } from "react";

const AGE_KEY = "pulsegay:age-ok";
const DESIGNER_KEY = "pulsegay:designer";

function alreadyOk(): boolean {
  try {
    if (localStorage.getItem(DESIGNER_KEY) === "1") return true;
    if (localStorage.getItem(AGE_KEY) === "1") return true;
    if (sessionStorage.getItem(AGE_KEY) === "1") return true;
  } catch {
    // ignore
  }
  return false;
}

export function AgeGate() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (alreadyOk()) return;
    // Local concepteur : ne bloque jamais
    if (
      typeof window !== "undefined" &&
      (window.location.hostname === "127.0.0.1" ||
        window.location.hostname === "localhost")
    ) {
      try {
        localStorage.setItem(DESIGNER_KEY, "1");
        localStorage.setItem(AGE_KEY, "1");
      } catch {
        // ignore
      }
      return;
    }
    setOpen(true);
  }, []);

  if (!open) return null;

  function accept() {
    try {
      localStorage.setItem(AGE_KEY, "1");
      sessionStorage.setItem(AGE_KEY, "1");
    } catch {
      // ignore
    }
    setOpen(false);
  }

  return (
    <div className="age-gate" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
      <div className="age-gate-card">
        <p className="eyebrow">18+</p>
        <h2 id="age-gate-title">PulseGay est réservé aux adultes.</h2>
        <p>
          Ce site s’adresse uniquement aux personnes majeures (18 ans et plus).
          En continuant, tu confirmes avoir au moins 18 ans.
        </p>
        <div className="age-gate-actions">
          <button type="button" className="button button-gradient" onClick={accept}>
            J’ai 18 ans ou plus
          </button>
          <a className="button button-outline" href="https://www.google.com">
            Quitter
          </a>
        </div>
      </div>
    </div>
  );
}
