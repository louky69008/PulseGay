import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl } from "../../lib/seo";

export const metadata: Metadata = {
  title: "After d’After — soirées entre hommes gays et bis",
  description:
    "Propose ou rejoins une soirée After d’After sur PulseGay : apéro, chill ou soirée à l’appart entre adultes consentants. Demandes validées par l’hôte, adresse privée réservée aux participants acceptés.",
  alternates: { canonical: "/after-d-after" },
  openGraph: {
    title: "After d’After · PulseGay",
    description:
      "Soirées en appartement entre hommes gays et bis. Demande d’accès, validation par l’hôte, adresse privée.",
    url: absoluteUrl("/after-d-after"),
    type: "website",
  },
};

export default function AfterDAfterPage() {
  return (
    <main className="privacy-sheet seo-page">
      <Link href="/">← Accueil PulseGay</Link>
      <p className="eyebrow">FORMAT PHARE</p>
      <h1>After d’After</h1>
      <p>
        L’After d’After, c’est une soirée organisée chez un hôte : apéro, chill
        ou ambiance plus festive, entre hommes gays et bis majeurs. Sur PulseGay,
        tu proposes ta soirée ou tu demandes à rejoindre celle d’un autre membre.
      </p>

      <h2>Comment ça marche</h2>
      <ol className="seo-steps">
        <li>
          <strong>Crée ton profil</strong> — photo, ville, intentions claires.
        </li>
        <li>
          <strong>Propose ou parcours</strong> — publie une After ou parcours les
          soirées près de chez toi.
        </li>
        <li>
          <strong>Envoie une demande</strong> — l’hôte accepte ou refuse. Aucune
          adresse n’est visible avant acceptation.
        </li>
        <li>
          <strong>Retrouve le groupe</strong> — une fois accepté, l’adresse privée
          et les infos utiles apparaissent.
        </li>
      </ol>

      <h2>Pourquoi PulseGay</h2>
      <ul>
        <li>Réservé aux adultes (18+), communauté gay et bi francophone.</li>
        <li>Demandes contrôlées par l’hôte — pas d’arrivée surprise.</li>
        <li>Adresse privée uniquement pour les participants acceptés.</li>
        <li>Signalement et modération intégrés.</li>
      </ul>

      <h2>Conseils pour les hôtes</h2>
      <p>
        Indique clairement le cadre (apéro, chill, dress code éventuel), le
        nombre de places et les attentes. Vérifie les profils avant d’accepter.
        Tu restes libre de refuser une demande sans justification.
      </p>

      <p className="seo-cta-row">
        <a className="button button-gradient" href="/connexion">
          Rejoindre PulseGay
        </a>
        <Link href="/salons">Voir les salons thématiques →</Link>
      </p>
    </main>
  );
}
