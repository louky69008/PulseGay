"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

const STORAGE_KEY = "pulsegay:inscription";

function loadDraft() {
  if (typeof sessionStorage === "undefined") return { email: "", pseudo: "" };
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { email: "", pseudo: "" };
    const parsed = JSON.parse(raw);
    return {
      email: typeof parsed.email === "string" ? parsed.email : "",
      pseudo: typeof parsed.pseudo === "string" ? parsed.pseudo : "",
    };
  } catch {
    return { email: "", pseudo: "" };
  }
}

function saveDraft(email: string, pseudo: string) {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ email, pseudo }));
  } catch {
    // stockage indisponible, on ignore
  }
}

export default function InscriptionPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    pseudo: "",
    birthdate: "",
    city: "",
    consent: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const draft = loadDraft();
    if (draft.email) setForm((prev) => ({ ...prev, email: draft.email }));
    if (draft.pseudo) setForm((prev) => ({ ...prev, pseudo: draft.pseudo }));
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json() as { error?: string; verification?: string; verificationRequired?: boolean };
      if (!response.ok) {
        setError(data.error ?? "Inscription impossible.");
        return;
      }
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      router.push(data.verificationRequired || data.verification === "sent" ? "/verifier-email" : "/espace?onglet=profils");
      router.refresh();
    } catch {
      setError("Inscription impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="site-shell" style={{ maxWidth: 480, margin: "0 auto", padding: "2rem 1rem" }}>
      <h1>Créer un compte PulseGay</h1>
      <p>Réservé aux adultes de 18 ans et plus.</p>
      <form onSubmit={onSubmit} className="form-grid" style={{ display: "grid", gap: "1rem", marginTop: "1.5rem" }}>
        <label>
          Adresse e-mail
          <input
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              saveDraft(e.target.value, form.pseudo);
            }}
            className="inscription-input"
          />
        </label>
        <label>
          Mot de passe (8 caractères minimum)
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="inscription-input"
          />
        </label>
        <label>
          Pseudo
          <input
            type="text"
            autoComplete="username"
            required
            minLength={2}
            maxLength={32}
            value={form.pseudo}
            onChange={(e) => {
              setForm({ ...form, pseudo: e.target.value });
              saveDraft(form.email, e.target.value);
            }}
            className="inscription-input"
          />
        </label>
        <label>
          Date de naissance
          <input
            type="date"
            required
            value={form.birthdate}
            onChange={(e) => setForm({ ...form, birthdate: e.target.value })}
            className="inscription-input"
          />
        </label>
        <label>
          Ville
          <input
            type="text"
            required
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="inscription-input"
          />
        </label>
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          J’accepte les <a href="/cgu">conditions</a> et la <a href="/confidentialite">politique de confidentialité</a>.
        </label>
        {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
        <button type="submit" className="simple-button" disabled={busy}>
          {busy ? "Création…" : "Créer mon compte"}
        </button>
      </form>
      <p style={{ marginTop: "1rem" }}>
        Déjà un compte ? <a href="/connexion">Se connecter</a>
      </p>
    </main>
  );
}
