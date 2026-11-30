import Link from "next/link";
import { SponsoredCard } from "../components/sponsored-card";
import { HOUSE_AD } from "../../lib/advertisements";

export const metadata = {
  title: "Devenir partenaire",
  description:
    "Proposez votre bar, lieu, marque ou événement sur PulseGay : emplacements publicitaires identifiés, sans profilage ni régie tierce.",
  alternates: { canonical: "/partenaires" },
  robots: { index: true, follow: true },
};

export default function Partenaires() {
  return <main className="privacy-sheet"><Link href="/">← Accueil PulseGay</Link>
    <h1>Votre entreprise, au cœur des rencontres.</h1>
    <p>Un bar, un lieu culturel, une marque, un service ou un événement : PulseGay prépare des espaces publicitaires discrets, intégrés à la grille de découverte.</p>
    <h2>Le format de votre emplacement</h2>
    <div className="partners-ad-preview"><SponsoredCard advertisement={HOUSE_AD} /></div>
    <p>Exemple d’emplacement : aucune entreprise n’a encore acheté cette carte.</p>
    <h2>Un partenariat transparent</h2>
    <p>Votre carte est toujours identifiée « Publicité · Sponsorisé ». Elle n’est jamais présentée comme un profil de membre et ne remplace aucun utilisateur.</p>
    <h2>Une diffusion sans profilage</h2>
    <p>Pas de régie tierce ni de pixel de suivi. Aucun ciblage sur les conversations, la santé, l’orientation ou les préférences personnelles des membres. Les visuels sont hébergés par PulseGay.</p>
    <h2>Parlons de votre projet</h2>
    <p>Présentez votre entreprise, votre site, votre visuel et les dates souhaitées. Les conditions et le tarif de diffusion seront convenus directement avec l’éditeur.</p>
    <a className="button button-gradient" href="mailto:bykenzo@hotmail.fr?subject=Partenariat%20publicitaire%20PulseGay">Proposer un partenariat</a>
    <p>Aucun paiement ni réservation automatique sur cette page. Une demande n’entraîne aucun engagement.</p>
  </main>;
}
