import Link from "next/link";
import { LEGAL, legalIsComplete } from "../../lib/legal";

export const metadata = {
  title: "Mentions légales",
  description:
    "Mentions légales PulseGay : éditeur, hébergeur Cloudflare, contact et informations légales.",
  alternates: { canonical: "/mentions-legales" },
  robots: { index: true, follow: true },
};

export default function MentionsLegales() {
  const complete = legalIsComplete();
  return (
    <main className="privacy-sheet">
      <Link href="/">← Accueil PulseGay</Link>
      <h1>Mentions légales</h1>

      <h2>Éditeur</h2>
      <p>
        Le site PulseGay est édité par <strong>{LEGAL.editorName}</strong>,
        responsable de la publication et responsable du traitement des données.
      </p>
      <p>
        Statut : {LEGAL.editorStatus}.
        {LEGAL.editorAddress ? (
          <>
            <br />
            Adresse : {LEGAL.editorAddress}
          </>
        ) : (
          <>
            <br />
            Adresse postale : à communiquer sur demande à{" "}
            <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>
            {!complete ? " (à compléter avant ouverture publique large)." : ""}
          </>
        )}
      </p>
      <p>
        Contact :{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>
      </p>

      <h2>Hébergeur</h2>
      <p>
        {LEGAL.hostName}
        <br />
        {LEGAL.hostAddress}
        <br />
        <a href={LEGAL.hostWebsite} rel="noopener noreferrer" target="_blank">
          {LEGAL.hostWebsite}
        </a>
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        Les contenus, marques et éléments graphiques de PulseGay sont protégés.
        Toute reproduction non autorisée est interdite.
      </p>

      <p>
        <a href="/cgu">Conditions d’utilisation</a>
        {" · "}
        <a href="/confidentialite">Confidentialité</a>
      </p>
    </main>
  );
}
