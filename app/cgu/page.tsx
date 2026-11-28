import Link from "next/link";

export const metadata = {
  title: "Conditions · PulseGay",
  robots: { index: false, follow: false },
};

export default function Conditions() {
  return (
    <main className="privacy-sheet">
      <Link href="/">← Accueil PulseGay</Link>
      <h1>Conditions d’utilisation</h1>
      <p>Éditeur : Loïc, joignable à bykenzo@hotmail.fr.</p>
      <h2>Qui peut s’inscrire</h2>
      <p>
        PulseGay est réservé aux personnes de 18 ans et plus. Tu fournis une
        date de naissance exacte et une adresse e-mail qui t’appartient.
      </p>
      <h2>Ce que tu peux faire</h2>
      <p>
        Tu peux créer un profil, proposer ou rejoindre un chill, et écrire aux
        membres qui ont accepté l’échange. L’adresse exacte d’un chill n’est
        donnée qu’aux personnes acceptées par l’organisateur.
      </p>
      <h2>Ce qui est interdit</h2>
      <p>
        Pas de harcèlement, pas de contenu illégal, pas d’usurpation, pas de
        publicité déguisée, pas de compte pour un mineur. Un signalement peut
        entraîner le retrait d’un contenu ou d’un compte.
      </p>
      <h2>Offres</h2>
      <p>
        Au lancement, les formules payantes sont offertes. Les prix affichés et
        barrés sont les tarifs prévus. Rien n’est encaissé tant que le paiement
        n’est pas ouvert. Les conditions de renouvellement seront publiées avant
        le premier prélèvement.
      </p>
      <h2>Compte</h2>
      <p>
        Tu peux exporter tes données et supprimer ton compte depuis ton profil.
        La suppression retire le profil et les contenus liés.
      </p>
    </main>
  );
}
