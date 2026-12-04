"use client";

import { useState } from "react";
import { useRouter } from "@/lib/navigation";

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
      router.refresh();
      router.push(data.verificationRequired || data.verification === "sent" ? "/verifier-email" : "/espace?onglet=profils");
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
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>
          Mot de passe (8 caractères minimum)
          <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <label>
          Pseudo
          <input type="text" required minLength={2} maxLength={32} value={form.pseudo} onChange={(e) => setForm({ ...form, pseudo: e.target.value })} />
        </label>
        <label>
          Date de naissance
          <input type="date" required value={form.birthdate} onChange={(e) => setForm({ ...form, birthdate: e.target.value })} />
        </label>
        <label>
          Ville
          <input type="text" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </label>
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          J’accepte les conditions et la politique de confidentialité.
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
