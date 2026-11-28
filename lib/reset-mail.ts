import { isValidEmail } from "./auth.ts";

export type ResetMailOptions = {
  apiKey?: string;
  sender?: string;
  publicUrl?: string;
  allowLoopback?: boolean;
};
export type ResetMailer = {
  origin: string;
  send(email: string, link: string): Promise<boolean>;
};

export function createResetMailer(options: ResetMailOptions, purpose: "reset" | "verification" = "reset"): ResetMailer | null {
  if (!options.apiKey || !options.sender || !isValidEmail(options.sender)) return null;
  let url: URL;
  try {
    url = new URL(options.publicUrl ?? "");
  } catch {
    return null;
  }
  const loopback = options.allowLoopback && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
  return {
    origin: url.origin,
    async send(email, link) {
      try {
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": options.apiKey!, "content-type": "application/json" },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            sender: { email: options.sender, name: "PulseGay" },
            to: [{ email }],
            subject: purpose === "verification" ? "Confirme ton adresse e-mail PulseGay" : "Réinitialise ton mot de passe PulseGay",
            textContent: purpose === "verification"
              ? `Confirme ton adresse e-mail dans les 24 heures :\n${link}\n\nCe lien ne sert qu’une fois. Si tu n’as pas créé de compte PulseGay, ignore ce message.`
              : `Choisis un nouveau mot de passe dans les 30 minutes :\n${link}\n\nCe lien ne sert qu’une fois. Si tu n’as pas demandé ce changement, ignore ce message.`,
          }),
        });
        // Le corps fournisseur peut contenir des données personnelles : ne pas le journaliser.
        await response.body?.cancel();
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}
