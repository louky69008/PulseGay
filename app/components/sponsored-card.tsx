import { ArrowUpRight } from "lucide-react";
import type { Advertisement } from "../../lib/advertisements";
import "./sponsored-card.css";

/** Carte pub calquée sur une carte profil découverte, avec mention Publicité obligatoire. */
export function SponsoredCard({ advertisement: ad }: { advertisement: Advertisement }) {
  const initial = (ad.advertiser?.[0] || "P").toUpperCase();
  return (
    <article className="discovery-card sponsored-card" aria-label={`Publicité de ${ad.advertiser}`}>
      <a
        className="sponsored-card-link"
        href={ad.destination}
        target={ad.house ? undefined : "_blank"}
        rel="sponsored noopener noreferrer"
        referrerPolicy="no-referrer"
        aria-label={`Publicité · ${ad.advertiser} : ${ad.title}${ad.house ? "" : " (nouvel onglet)"}`}
      >
        <span className="sponsored-card-label">
          Publicité
          <span className="sponsored-card-disclosure">
            {" "}
            · {ad.house ? "Emplacement" : "Partenaire"}
          </span>
        </span>
        {ad.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- Visuel campagne hébergé localement.
          <img className="sponsored-card-image" src={ad.image} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="discovery-card-photo discovery-photo-empty sponsored-card-fallback" aria-hidden="true">
            <span>{initial}</span>
          </span>
        )}
        <span className="discovery-card-shade sponsored-card-shade" />
        <span className="discovery-card-copy sponsored-card-copy">
          <strong>
            {ad.advertiser}
            <span className="sponsored-card-badge" aria-hidden="true">
              Ad
            </span>
          </strong>
          <small>{ad.title}</small>
          <span className="sponsored-card-desc">{ad.description}</span>
          <b>
            {ad.house ? "Devenir partenaire" : "Découvrir"}
            <ArrowUpRight size={13} aria-hidden="true" />
          </b>
        </span>
      </a>
    </article>
  );
}
