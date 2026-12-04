import Link from "@/lib/navigation";

export const metadata = {
  title: "Mentions légales · PulseGay",
  robots: { index: false, follow: false },
};

export default function MentionsLegales() {
  return (
    <main className="privacy-sheet">
      <Link href="/">← Accueil PulseGay</Link>
      <h1>Mentions légales</h1>
      <p>
        Le site PulseGay est édité par Loïc, responsable de la publication et
        responsable du traitement des données. Contact : bykenzo@hotmail.fr.
      </p>
      <p>
        L’hébergement technique est assuré par Cloudflare. L’adresse postale de
        l’éditeur et le statut juridique seront ajoutés avant l’ouverture
        publique.
      </p>
      <p>
        <a href="/cgu">Conditions d’utilisation</a>
        {" · "}
        <a href="/confidentialite">Confidentialité</a>
      </p>
    </main>
  );
}
