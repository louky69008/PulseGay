import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl, SITE_DEFAULT_DESCRIPTION } from "../../lib/seo";

export const metadata: Metadata = {
  title: "À propos",
  description: SITE_DEFAULT_DESCRIPTION,
  alternates: { canonical: "/a-propos" },
  openGraph: {
    title: "À propos · PulseGay",
    description: SITE_DEFAULT_DESCRIPTION,
    url: absoluteUrl("/a-propos"),
    type: "website",
  },
};

export default function AProposPage() {
  return (
    <main className="privacy-sheet seo-page">
      <Link href="/">← Accueil PulseGay</Link>
      <p className="eyebrow">PULSEGAY</p>
      <h1>Des moments vrais, à vivre ensemble.</h1>
      <p>
        PulseGay est une plateforme francophone pour hommes gays et bis majeurs
        qui veulent sortir du scroll infini : proposer une sortie, rejoindre un
        chill, organiser une After d’After, ou simplement trouver un groupe près
        de chez soi.
      </p>

      <h2>Ce qu’on propose</h2>
      <ul>
        <li>
          <strong>Découverte</strong> — profils et propositions près de toi.
        </li>
        <li>
          <strong>Salons</strong> — espaces thématiques (général, Trans/Trav,
          Pompeurs).
        </li>
        <li>
          <strong>After d’After</strong> — soirées chez un hôte, avec demandes
          validées et adresse privée.
        </li>
        <li>
          <strong>Application installable</strong> — PulseGay s’ajoute à
          l’écran d’accueil (PWA).
        </li>
      </ul>

      <h2>Nos règles de base</h2>
      <ul>
        <li>18 ans minimum, sans exception.</li>
        <li>Consentement et respect — signalement disponible.</li>
        <li>Pas de vente de données à des régies publicitaires tierces.</li>
        <li>Les publicités partenaires sont clairement identifiées.</li>
      </ul>

      <h2>Contact</h2>
      <p>
        Questions, partenariats ou signalement hors app :{" "}
        <a href="mailto:bykenzo@hotmail.fr">bykenzo@hotmail.fr</a>
      </p>

      <p className="seo-cta-row">
        <a className="button button-gradient" href="/connexion">
          Créer mon compte
        </a>
        <Link href="/cgu">Lire les conditions →</Link>
      </p>
    </main>
  );
}
