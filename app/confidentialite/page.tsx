export const metadata = {
  title: "Confidentialité · PulseGay",
  robots: { index: false, follow: false },
};

export default function Confidentialite() {
  return (
    <main className="privacy-sheet">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Retour à l’accueil en navigation native sur Sites. */}
      <a href="/">← Accueil PulseGay</a>
      <h1>Confidentialité</h1>
      <p>
        Cette notice décrit le fonctionnement de la version privée de PulseGay.
      </p>

      <h2>Profil et majorité</h2>
      <p>
        La connexion à cet aperçu passe par Sites. PulseGay associe ton profil à
        l’identifiant transmis par Sites. La date de naissance déclarée sert à
        vérifier que tu as au moins 18 ans. Les autres membres majeurs voient
        ton pseudo, ta ville, ta bio et ton âge si tu choisis de l’afficher.
      </p>
      <p>
        Le fait de rejoindre cette communauté peut révéler des informations
        sensibles. Tu choisis de créer ton profil en donnant ton consentement
        exprès, que tu peux retirer en supprimant ton profil.
      </p>
      <p>
        Les pseudos de réseaux sociaux que tu renseignes sont visibles par les
        membres majeurs inscrits qui ouvrent ta fiche. Pour les rubriques « Je suis… »
        et « Prévention et santé sexuelle », PulseGay enregistre et affiche le choix
        uniquement avec ton consentement explicite. Choisis « Je le garde pour moi »
        et enregistre pour retirer l’information. Ton adresse e-mail est visible
        dans tes réglages personnels.
      </p>

      <h2>Chills et discussions</h2>
      <p>
        Les membres majeurs peuvent voir les titres et descriptions des chills,
        la ville et le quartier. L’adresse saisie dans le champ privé est
        accessible à l’organisateur et aux personnes acceptées. Évite de mettre
        une adresse dans un titre ou une description.
      </p>
      <p>
        Les échanges liés à une candidature sont réservés à l’organisateur et au
        candidat. Les signalements sont enregistrés pour la modération.
      </p>

      <h2>Carte et géolocalisation</h2>
      <p>
        Ta position est masquée par défaut. Si tu choisis de la partager,
        PulseGay enregistre le dernier point partagé et sa date. En mode
        approximatif, seul le point arrondi est envoyé et conservé. En mode
        exact, les membres majeurs inscrits peuvent voir le point fourni par
        ton appareil. Tu peux masquer ta position depuis la carte à tout moment.
      </p>
      <p>
        Le fond de carte est chargé auprès d’OpenStreetMap. Ton navigateur lui
        transmet les informations techniques nécessaires au chargement du fond,
        dont ton adresse IP et la zone générale affichée. Les repères de membres
        sont ajoutés par PulseGay.
      </p>

      <h2>Exporter ou supprimer tes données</h2>
      <p>
        Depuis ton profil, tu peux télécharger les données que tu as fournies au
        format JSON et supprimer ton profil PulseGay avec les données associées.
        Ton compte de connexion Sites reste distinct.
      </p>
      <p>
        En savoir plus sur{" "}
        <a href="https://www.cnil.fr/fr/passer-laction/les-droits-des-personnes-sur-leurs-donnees">
          les droits sur tes données auprès de la CNIL
        </a>
        .
      </p>
    </main>
  );
}
