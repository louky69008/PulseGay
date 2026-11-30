"use client";

import { useCallback, useEffect, useState } from "react";

type MemberRow = {
  id: string;
  pseudo: string;
  email: string | null;
  role: string;
  city: string;
  joined_at: string | null;
  suspended_at: string | null;
};

export function MembersDesk({ canChangeRoles }: { canChangeRoles: boolean }) {
  const [q, setQ] = useState("");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async (query = "") => {
    const response = await fetch(`/api/admin/users${query ? `?q=${encodeURIComponent(query)}` : ""}`, {
      cache: "no-store",
    });
    const data = (await response.json()) as { error?: string; members?: MemberRow[] };
    if (!response.ok) throw new Error(data.error ?? "Chargement impossible.");
    setMembers(data.members ?? []);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch(() => setError("Impossible de charger les membres."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(targetId: string, action: "suspend" | "unsuspend" | "role", role?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target_id: targetId, action, role }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Action refusée.");
      await load(q);
      setMessage(
        action === "suspend"
          ? "Compte suspendu."
          : action === "unsuspend"
            ? "Suspension levée."
            : "Rôle mis à jour.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ops-panel">
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <form
        className="ops-search"
        onSubmit={(event) => {
          event.preventDefault();
          void load(q).catch(() => setError("Recherche impossible."));
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Pseudo, e-mail ou ville"
          aria-label="Rechercher un membre"
        />
        <button className="button button-outline" type="submit" disabled={busy}>
          Rechercher
        </button>
      </form>
      <div className="ops-table-wrap">
        <table className="ops-table">
          <thead>
            <tr>
              <th>Membre</th>
              <th>Rôle</th>
              <th>État</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.id}>
                <td>
                  <strong>{member.pseudo}</strong>
                  <div className="ops-meta">
                    <span>{member.email ?? "sans e-mail"}</span>
                    <span>{member.city}</span>
                  </div>
                </td>
                <td>{member.role}</td>
                <td>
                  {member.suspended_at ? (
                    <span className="ops-pill danger">Suspendu</span>
                  ) : (
                    <span className="ops-pill ok">Actif</span>
                  )}
                </td>
                <td>
                  <div className="ops-actions">
                    {member.suspended_at ? (
                      <button
                        type="button"
                        className="button button-outline"
                        disabled={busy}
                        onClick={() => void act(member.id, "unsuspend")}
                      >
                        Lever
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button button-gradient"
                        disabled={busy}
                        onClick={() => void act(member.id, "suspend")}
                      >
                        Suspendre
                      </button>
                    )}
                    {canChangeRoles && (
                      <select
                        aria-label={`Rôle de ${member.pseudo}`}
                        disabled={busy}
                        value={member.role}
                        onChange={(e) => void act(member.id, "role", e.target.value)}
                      >
                        <option value="member">member</option>
                        <option value="moderator">moderator</option>
                        <option value="admin">admin</option>
                      </select>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!members.length && <p className="ops-empty">Aucun membre trouvé.</p>}
      </div>
    </section>
  );
}
