"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Ticket = {
  id: string;
  subject: string;
  status: string;
  created_at: string;
};

const STATUS: Record<string, string> = {
  open: "Ouvert",
  in_progress: "En cours",
  resolved: "Résolu",
  closed: "Fermé",
};

export default function AidePage() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function load() {
    const response = await fetch("/api/support", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { tickets?: Ticket[] };
    setTickets(data.tickets ?? []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setOk("");
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subject, body }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Envoi impossible.");
      setSubject("");
      setBody("");
      setOk("Ton message a été transmis à l’équipe.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="privacy-sheet">
      <Link href="/espace">← Espace membre</Link>
      <h1>Aide & support</h1>
      <p>
        Un souci de compte, un signalement déjà fait, une question sur After d’After
        ou un salon thématique ? Écris-nous ici.
      </p>
      {error && <p role="alert">{error}</p>}
      {ok && <p role="status">{ok}</p>}
      <form className="form-grid" onSubmit={onSubmit}>
        <label>
          Sujet
          <input required minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label>
          Message
          <textarea required minLength={10} maxLength={4000} rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="button button-gradient" disabled={busy} type="submit">
          {busy ? "Envoi…" : "Envoyer"}
        </button>
      </form>
      <h2>Tes tickets</h2>
      {!tickets.length && <p>Aucun ticket pour l’instant.</p>}
      {tickets.map((ticket) => (
        <article className="moderation-item" key={ticket.id}>
          <h3>
            {ticket.subject} · {STATUS[ticket.status] ?? ticket.status}
          </h3>
          <p>{new Date(ticket.created_at).toLocaleString("fr-FR")}</p>
        </article>
      ))}
    </main>
  );
}
