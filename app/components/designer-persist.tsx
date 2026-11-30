"use client";

import { useEffect } from "react";

const DESIGNER_KEY = "pulsegay:designer";
const AGE_KEY = "pulsegay:age-ok";

/** Marque le navigateur comme concepteur (permanent) + saute l’age-gate. */
export function DesignerPersist({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) return;
    try {
      localStorage.setItem(DESIGNER_KEY, "1");
      localStorage.setItem(AGE_KEY, "1");
      sessionStorage.setItem(AGE_KEY, "1");
    } catch {
      // ignore
    }
  }, [active]);
  return null;
}

export function isDesignerBrowser(): boolean {
  try {
    return localStorage.getItem(DESIGNER_KEY) === "1";
  } catch {
    return false;
  }
}
