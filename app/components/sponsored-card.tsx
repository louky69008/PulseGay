import { ArrowUpRight, Megaphone } from "lucide-react";
import type { Advertisement } from "../../lib/advertisements";
import "./sponsored-card.css";

export function SponsoredCard({ advertisement: ad }: { advertisement: Advertisement }) {
  return (
    <article className="discovery-card sponsored-card" aria-label={`Publicité de ${ad.advertiser}`}>
      <a className="sponsored-card-link" href={ad.destination} target={ad.house ? undefined : "_blank"}
        rel="sponsored noopener noreferrer" referrerPolicy="no-referrer" aria-label={`Publicité · ${ad.advertiser} : ${ad.title}${ad.house ? "" : " (nouvel onglet)"}`}>
        <span className="sponsored-card-label">Publicité<span className="sponsored-card-disclosure"> · {ad.house ? "Emplacement" : "Sponsorisé"}</span></span>
        {ad.image
          // eslint-disable-next-line @next/next/no-img-element -- Visuel de campagne hébergé localement, aucun pixel annonceur.
          ? <img className="sponsored-card-image" src={ad.image} alt="" loading="lazy" decoding="async" />
          : <span className="sponsored-card-visual" aria-hidden="true"><span className="sponsored-card-orbit" /><Megaphone strokeWidth={1.5} /><small>{ad.house ? "VOTRE MARQUE" : "PARTENAIRE"}</small></span>}
        <span className="sponsored-card-shade" />
        <span className="sponsored-card-copy"><small>{ad.advertiser}</small><strong>{ad.title}</strong><span>{ad.description}</span><b>{ad.house ? "Devenir partenaire" : "Découvrir"}<ArrowUpRight size={13} aria-hidden="true" /></b></span>
      </a>
    </article>
  );
}
