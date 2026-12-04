"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "@/lib/navigation";

function destinationOf(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/espace?onglet=profils";
}

export default function ConnexionPage() {
  const router = useRouter();
  const destination = destinationOf(useSearchParams().get("return_to"));
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json() as { error?: string; verificationRequired?: boolean };
      if (!response.ok) {
        setError(data.error ?? "Connexion impossible.");
        return;
      }
      router.refresh();
      router.push(data.verificationRequired ? "/verifier-email" : destination);
    } catch {
      setError("Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Se connecter à PulseGay</h1>
      <form onSubmit={onSubmit} className="form-grid" style={{ display: "grid", gap: "1rem", marginTop: "1.5rem" }}>
        <label>
          Adresse e-mail
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>
          Mot de passe
          <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <a href="/mot-de-passe-oublie">Mot de passe oublié</a>
        {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
        <button type="submit" className="simple-button" disabled={busy}>
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <p style={{ marginTop: "1rem" }}>
        Pas encore de compte ? <a href="/inscription">Créer un compte</a>
      </p>
    </main>
  );
}
