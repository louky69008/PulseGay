/** Config SEO publique. Remplace `SITE_URL` via `PULSEGAY_PUBLIC_URL` à la mise en prod. */

export const SITE_NAME = "PulseGay";
export const SITE_TAGLINE = "Salons, sorties et After d’After entre hommes gays et bis";
export const SITE_DEFAULT_DESCRIPTION =
  "PulseGay, la communauté francophone 18+ pour proposer et rejoindre des sorties de groupe, des salons thématiques et des soirées After d’After. Gratuit pour commencer.";

export function siteUrl() {
  try {
    const fromProcess =
      typeof process !== "undefined" ? process.env.PULSEGAY_PUBLIC_URL : "";
    if (fromProcess) return fromProcess.replace(/\/$/, "");
  } catch {
    // ignore
  }
  return "https://pulsegay.fr";
}

export function absoluteUrl(path = "/") {
  const base = siteUrl();
  if (!path || path === "/") return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export const PUBLIC_NAV = [
  { href: "/", label: "Accueil" },
  { href: "/after-d-after", label: "After d’After" },
  { href: "/salons", label: "Salons" },
  { href: "/a-propos", label: "À propos" },
  { href: "/abonnement", label: "Offres" },
  { href: "/partenaires", label: "Partenaires" },
] as const;

export const LEGAL_NAV = [
  { href: "/cgu", label: "CGU" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/aide", label: "Aide" },
] as const;
