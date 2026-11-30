"use client";

import type { FormEvent } from "react";
import { AFTER_LISTING_KINDS } from "../lib/rooms";
import { categories } from "./pulse-ui";

export function CreateForm({
  create,
  setCreate,
  onSubmit,
  busy,
}: {
  create: {
    title: string;
    description: string;
    category: string;
    listing_kind: string;
    city: string;
    district: string;
    starts_at: string;
    capacity: string;
    address: string;
  };
  setCreate: (c: {
    title: string;
    description: string;
    category: string;
    listing_kind: string;
    city: string;
    district: string;
    starts_at: string;
    capacity: string;
    address: string;
  }) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Publier dans After d’After</h2>
      <p>
        Donne assez de détails pour que les membres sachent à quoi s’attendre.
        L’adresse exacte reste réservée aux participants acceptés.
      </p>
      <form className="form-grid" onSubmit={onSubmit}>
        <label className="field field-full">Type d’annonce
          <select aria-label="Type d’annonce" value={create.listing_kind} onChange={(event) => setCreate({ ...create, listing_kind: event.target.value,
            ...(event.target.value === "looking" ? { category: "soiree", address: "" } : {}) })}>
            {AFTER_LISTING_KINDS.map((entry) => <option value={entry.id} key={entry.id}>{entry.label}</option>)}
          </select>
        </label>
        {create.listing_kind === "looking" && <p className="field-full">Indique la ville, la date souhaitée et tes attentes. Les organisateurs pourront te proposer leur soirée en privé. Aucune adresse n’est demandée.</p>}
        <label className="field field-full">
          Titre
          <input
            required
            minLength={3}
            maxLength={90}
            value={create.title}
            onChange={(e) => setCreate({ ...create, title: e.target.value })}
            placeholder="Ex. Un verre après le travail"
          />
        </label>
        <label className="field field-full">
          Description
          <textarea
            required
            minLength={5}
            maxLength={2000}
            value={create.description}
            onChange={(e) =>
              setCreate({ ...create, description: e.target.value })
            }
            placeholder="L’ambiance, le programme, les infos utiles…"
          />
        </label>
        <label className="field">
          Catégorie
          <select
            value={create.category}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, category: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nombre de places
          <input
            required
            type="number"
            min="1"
            max="150"
            value={create.capacity}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, capacity: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={create.city}
            onChange={(e) => setCreate({ ...create, city: e.target.value })}
          />
        </label>
        <label className="field">
          Quartier
          <input
            maxLength={70}
            value={create.district}
            onChange={(e) => setCreate({ ...create, district: e.target.value })}
          />
        </label>
        <label className="field">
          Date et heure
          <input
            required
            type="datetime-local"
            value={create.starts_at}
            onChange={(e) =>
              setCreate({ ...create, starts_at: e.target.value })
            }
          />
        </label>
        <label className="field">
          Adresse exacte (privée)
          <input
            maxLength={240}
            value={create.address}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, address: e.target.value })}
          />
        </label>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            type="submit"
            disabled={busy}
          >
            Publier l’annonce
          </button>
        </div>
      </form>
    </section>
  );
}
