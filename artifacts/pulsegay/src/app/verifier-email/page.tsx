"use client";

import { useEffect, useState } from "react";

type VerificationStatus = { authenticated: boolean; verified?: boolean; deliveryEnabled?: boolean };

export default function VerifierEmail() {
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const syncToken = () => setHasToken(new URLSearchParams(window.location.hash.slice(1)).has("token"));
    window.addEventListener("hashchange", syncToken);
    const timer = window.setTimeout(() => {
      syncToken();
      void fetch("/api/auth/verify", { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("La vérification est momentanément indisponible.");
          setStatus(await response.json() as VerificationStatus);
        }).catch(() => {
          if (!controller.signal.aborted) setError("Impossible de charger la vérification. Réessaie plus tard.");
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", syncToken);
      controller.abort();
    };
  }, []);

  async function submit(confirm: boolean) {
    setBusy(true); setError(""); setMessage("");
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    try {
      const response = await fetch(confirm ? "/api/auth/verify" : "/api/auth/verify/request", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(confirm ? { token } : {}),
      });
      const body = await response.json() as { error?: string; message?: string };
      if (!response.ok) { setError(body.error ?? "La vérification a échoué."); return; }
      setMessage(body.message ?? "Demande enregistrée.");
      if (confirm) {
        setStatus((previous) => ({ authenticated: previous?.authenticated ?? false, verified: true }));
        setHasToken(false);
        window.history.replaceState(null, "", window.location.pathname);
      }
    } catch {
      setError("La vérification est momentanément indisponible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Vérifier mon adresse e-mail</h1>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {status?.verified ? (
        <p>Ton adresse est vérifiée. <a href="/espace?onglet=profils">Ouvrir mon espace</a></p>
      ) : hasToken ? (
        <>
          <p>Confirme que cette adresse t’appartient. Le lien reçu expire après 24 heures et ne sert qu’une fois.</p>
          <button className="simple-button" type="button" disabled={busy} onClick={() => void submit(true)}>
            {busy ? "Vérification…" : "Confirmer mon adresse"}
          </button>
        </>
      ) : status?.authenticated ? (
        <>
          <p>{status.deliveryEnabled
            ? "Vérifie tes e-mails et les indésirables. Tu peux demander un nouveau lien ci-dessous."
            : "L’envoi d’e-mails n’est pas encore activé. Ton adresse n’est pas vérifiée, mais ton compte reste utilisable pendant les essais locaux."}</p>
          <button className="simple-button" type="button" disabled={busy || !status.deliveryEnabled} onClick={() => void submit(false)}>
            {busy ? "Envoi…" : "Renvoyer le lien de vérification"}
          </button>
          <p><a href="/espace?onglet=profils">Retour à mon espace</a></p>
        </>
      ) : status ? (
        <p>Connecte-toi pour demander un lien. <a href="/connexion?return_to=%2Fverifier-email">Se connecter</a></p>
      ) : <p>Chargement…</p>}
    </main>
  );
}
