"use client";

import { useState } from "react";
import { useRouter } from "@/lib/navigation";

export default function Reinitialiser() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    if (!/^[a-f0-9]{64}$/.test(token)) {
      setError("Ce lien n’est pas valide. Demande un nouveau lien de réinitialisation.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Le lien n'a pas fonctionné.");
        return;
      }
      window.history.replaceState(null, "", window.location.pathname);
      router.push("/connexion");
    } catch {
      setError("Le lien n'a pas fonctionné.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Nouveau mot de passe</h1>
      <form onSubmit={onSubmit} style={{ display: "grid", gap: "1rem", marginTop: "1.5rem" }}>
        <label>
          Nouveau mot de passe
          <input type="password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="simple-button" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
      </form>
    </main>
  );
}
