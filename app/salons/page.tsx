import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Salons thématiques — Trans/Trav, Pompeurs & plus",
  description:
    "Discute et organise des sorties dans les salons PulseGay : général, Trans/Trav, Pompeurs. Des espaces clairs pour trouver ton ambiance entre adultes consentants.",
  alternates: { canonical: "/salons" },
  openGraph: {
    title: "Salons thématiques · PulseGay",
    description:
      "Salons PulseGay : général, Trans/Trav, Pompeurs. Trouve ton espace et tes sorties.",
    url: absoluteUrl("/salons"),
    type: "website",
  },
};

const salons = [
  {
    name: "Salon général",
    text: "Le point de départ : sorties, chills, discussions ouvertes à toute la communauté PulseGay.",
  },
  {
    name: "Trans / Trav",
    text: "Un salon dédié aux membres et alliés Trans et Trav, pour échanger et organiser des moments en confiance.",
  },
  {
    name: "Pompeurs",
    text: "Un espace thématique pour ceux qui cherchent cette ambiance précise — profils et intentions affichées clairement.",
  },
];

export default function SalonsPage() {
  return (
    <main className="privacy-sheet seo-page">
      <Link href="/">← Accueil PulseGay</Link>
      <p className="eyebrow">COMMUNAUTÉ</p>
      <h1>Salons thématiques</h1>
      <p>
        PulseGay regroupe plusieurs salons pour que chacun trouve son rythme :
        discussion, organisation de sorties, After d’After. Les salons ne
        remplacent pas le respect mutuel — consentement et 18+ restent la base.
      </p>

      <div className="seo-salon-grid">
        {salons.map((salon) => (
          <article key={salon.name}>
            <h2>{salon.name}</h2>
            <p>{salon.text}</p>
          </article>
        ))}
      </div>

      <h2>Après les salons</h2>
      <p>
        Une fois connecté, tu peux passer du salon à une sortie concrète :
        proposer un chill, rejoindre une After d’After, ou simplement discuter
        avant de te déplacer.
      </p>

      <p className="seo-cta-row">
        <a className="button button-gradient" href="/connexion">
          Entrer dans les salons
        </a>
        <Link href="/after-d-after">Découvrir After d’After →</Link>
      </p>
    </main>
  );
}
