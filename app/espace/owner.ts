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
