"use client";

import type { FormEvent } from "react";
import type { ProfileDraft } from "./pulse-types";
import { PROFILE_TAGS } from "./pulse-ui";

export function Onboarding({
  profile,
  setProfile,
  onSubmit,
  busy,
}: {
  profile: ProfileDraft;
  setProfile: (profile: ProfileDraft) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Commence par te présenter</h2>
      <p>
        Ton profil sera visible par les autres membres. PulseGay est réservé aux
        personnes majeures.
      </p>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="field">
          Pseudo
          <input
            required
            minLength={2}
            maxLength={32}
            value={profile.pseudo}
            onChange={(e) => setProfile({ ...profile, pseudo: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={profile.city}
            onChange={(e) => setProfile({ ...profile, city: e.target.value })}
          />
        </label>
        <label className="field field-full">
          Quelques mots sur toi
          <textarea
            maxLength={500}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Tes envies de sorties, ce que tu aimes partager…"
          />
        </label>
        <label className="field">
          Date de naissance
          <input
            required
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            value={profile.birthdate}
            onChange={(e) =>
              setProfile({ ...profile, birthdate: e.target.value })
            }
          />
        </label>
        <label className="consent-label field-full">
          <input
            required
            type="checkbox"
            checked={profile.consent}
            onChange={(e) =>
              setProfile({ ...profile, consent: e.target.checked })
            }
          />
          <span>
            Je consens librement au traitement de mon profil et de mon
            appartenance à une communauté gay et bi pour utiliser PulseGay. Je
            confirme avoir au moins 18 ans.{" "}
            <a
              href="/confidentialite"
              target="_blank"
              rel="noopener noreferrer"
            >
              Lire la politique de confidentialité
            </a>
            .
          </span>
        </label>
        <fieldset className="profile-section field-full">
          <legend>Tags</legend>
          <p>Coche les tags qui te décrivent le mieux.</p>
          <div className="tag-grid">
            {PROFILE_TAGS.map((tag) => (
              <label className="consent-label" key={tag}>
                <input
                  type="checkbox"
                  checked={profile.tags.includes(tag)}
                  onChange={(event) =>
                    setProfile({
                      ...profile,
                      tags: event.target.checked
                        ? [...profile.tags, tag]
                        : profile.tags.filter((t) => t !== tag),
                    })
                  }
                />
                <span>{tag}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            disabled={busy}
            type="submit"
          >
            Créer mon profil
          </button>
        </div>
      </form>
    </section>
  );
}
