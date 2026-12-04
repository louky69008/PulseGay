"use client";

import { useState } from "react";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json() as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error ?? "La demande a échoué.");
        return;
      }
      setMessage(data.message ?? "Demande enregistrée.");

    } catch {
      setError("La demande a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Mot de passe oublié</h1>
      <p>Indique ton adresse. Le lien expire au bout de 30 minutes.</p>
      <form onSubmit={onSubmit} style={{ display: "grid", gap: "1rem", marginTop: "1.5rem" }}>
        <label>
          Adresse e-mail
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button type="submit" className="simple-button" disabled={busy}>
          {busy ? "Préparation…" : "Recevoir le lien"}
        </button>
      </form>
      <p><a href="/connexion">Retour à la connexion</a></p>
    </main>
  );
}
