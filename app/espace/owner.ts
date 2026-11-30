export function isSiteDesigner(
  email: string | undefined | null,
  ownerEmail: string | undefined | null,
): boolean {
  return Boolean(
    email?.trim() &&
      ownerEmail?.trim() &&
      email.trim().toLocaleLowerCase("en") ===
        ownerEmail.trim().toLocaleLowerCase("en"),
  );
}

/** Aperçu concepteur sans compte — flag explicite, ou URL locale (jamais en prod https publique). */
export function designerPreviewUnlocked(env: {
  PULSEGAY_DESIGNER_PREVIEW?: string;
  PULSEGAY_PUBLIC_URL?: string;
}): boolean {
  const flag =
    env.PULSEGAY_DESIGNER_PREVIEW ??
    (typeof process !== "undefined" ? process.env.PULSEGAY_DESIGNER_PREVIEW : undefined);
  if (flag === "true") return true;
  if (flag === "false") return false;
  const url = (
    env.PULSEGAY_PUBLIC_URL ??
    (typeof process !== "undefined" ? process.env.PULSEGAY_PUBLIC_URL : "") ??
    ""
  ).toLowerCase();
  return (
    url.startsWith("http://127.0.0.1") ||
    url.startsWith("http://localhost")
  );
}
