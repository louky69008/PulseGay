"use client";

import { useCallback, useEffect, useState } from "react";

type Ticket = {
  id: string;
  subject: string;
  body: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  author_pseudo: string | null;
  author_email: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  open: "Ouvert",
  in_progress: "En cours",
  resolved: "Résolu",
  closed: "Fermé",
};

export function SupportDesk() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/support", { cache: "no-store" });
    const data = (await response.json()) as { error?: string; tickets?: Ticket[] };
    if (!response.ok) throw new Error(data.error ?? "Chargement impossible.");
    setTickets(data.tickets ?? []);
    setNotes(
      Object.fromEntries((data.tickets ?? []).map((ticket) => [ticket.id, ticket.admin_note ?? ""])),
    );
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch(() => setError("Impossible de charger le support."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function update(id: string, status: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, status, admin_note: notes[id] ?? "" }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Mise à jour refusée.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Mise à jour impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ops-panel">
      {error && <p role="alert">{error}</p>}
      {!tickets.length && <p className="ops-empty">Aucun ticket pour le moment.</p>}
      {tickets.map((ticket) => (
        <article className="ops-row" key={ticket.id}>
          <div className="ops-meta">
            <span className={`ops-pill ${ticket.status === "open" ? "warn" : ticket.status === "resolved" || ticket.status === "closed" ? "ok" : ""}`}>
              {STATUS_LABEL[ticket.status] ?? ticket.status}
            </span>
            <span>{new Date(ticket.created_at).toLocaleString("fr-FR")}</span>
            <span>
              {ticket.author_pseudo ?? "membre"}
              {ticket.author_email ? ` · ${ticket.author_email}` : ""}
            </span>
          </div>
          <strong>{ticket.subject}</strong>
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{ticket.body}</p>
          <label>
            Note interne
            <textarea
              rows={2}
              value={notes[ticket.id] ?? ""}
              onChange={(e) => setNotes((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
              style={{ display: "block", width: "100%", marginTop: 6 }}
            />
          </label>
          <div className="ops-actions">
            <button type="button" className="button button-outline" disabled={busy} onClick={() => void update(ticket.id, "in_progress")}>
              En cours
            </button>
            <button type="button" className="button button-gradient" disabled={busy} onClick={() => void update(ticket.id, "resolved")}>
              Résoudre
            </button>
            <button type="button" className="button button-outline" disabled={busy} onClick={() => void update(ticket.id, "closed")}>
              Fermer
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
