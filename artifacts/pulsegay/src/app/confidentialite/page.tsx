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
        PulseGay est un site de sorties entre adultes. Cette notice décrit ce
        qui est enregistré aujourd’hui. Le responsable du traitement sera nommé
        dans les mentions légales : Loïc, bykenzo@hotmail.fr.
      </p>

      <h2>Compte et majorité</h2>
      <p>
        L’inscription se fait avec une adresse e-mail et un mot de passe. Le mot
        de passe est stocké sous forme d’empreinte, jamais en clair. La date de
        naissance sert uniquement à vérifier que tu as au moins 18 ans. Les
        autres membres voient ton pseudo, ta ville, ta bio et ton âge si tu
        choisis de l’afficher.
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

      <h2>Salons thématiques</h2>
      <p>Les salons Trans/Trav et Pompeurs/Pompeuses sont des catégories de profils, pas des conversations collectives. Ton profil n’y apparaît que si tu coches volontairement ton accord dans le salon. Ce choix, qui peut révéler un intérêt sensible, est visible aux membres adultes qui consultent le salon ; il ne détermine pas ton genre ni ton orientation. Tu peux consulter un salon sans y apparaître, retirer ton profil à tout moment et retrouver ce choix dans ton export de données. La suppression du compte retire aussi cette participation.</p>

      <h2>After d’After et discussions</h2>
      <p>
        Les membres majeurs peuvent voir les titres et descriptions des annonces After d’After,
        la ville et le quartier. L’adresse saisie dans le champ privé est
        accessible à l’organisateur et aux personnes acceptées. Évite de mettre
        une adresse dans un titre ou une description.
      </p>
      <p>
        Les échanges liés à une candidature sont réservés à l’organisateur et au
        candidat. Les signalements sont enregistrés pour la modération.
      </p>

      <h2>Albums privés</h2>
      <p>Les photos de ces albums ne font pas partie de la galerie du profil. Seuls toi et les membres auxquels tu as donné accès peuvent les ouvrir. Retire leur accès à tout moment. Un blocage annule le partage ; il ne peut pas effacer une copie déjà enregistrée par un destinataire. La suppression de l’album ou de ton compte retire les photos et leurs accès de PulseGay.</p>

      <h2>Carte</h2>
      <p>
        Ta position est masquée par défaut. Le partage exact est désactivé : si
        tu apparais sur la carte, seul un point arrondi est enregistré et montré.
        Tu peux retirer ce point à tout moment.
      </p>
      <p>
        Le fond de carte est chargé auprès d’OpenStreetMap. Ton navigateur lui
        transmet les informations techniques nécessaires au chargement du fond,
        dont ton adresse IP et la zone générale affichée. Les repères de membres
        sont ajoutés par PulseGay.
      </p>

      <h2>Publicité</h2>
      <p>La formule gratuite peut afficher des cartes identifiées « Publicité · Sponsorisé ». Les formules Essentiel et Libre n’en affichent pas. Les campagnes sont gérées directement par PulseGay, sans régie ni pixel de suivi. Aucun profil, conversation, donnée de santé ou préférence personnelle n’est transmis aux annonceurs ni utilisé pour cibler ces annonces.</p>
      <p>Les visuels sont hébergés sur PulseGay. Si tu choisis de cliquer sur un lien publicitaire, tu ouvres le site de l’annonceur, qui applique sa propre politique de confidentialité. PulseGay n’envoie ni ton identifiant de membre ni l’adresse de la page visitée avec ce lien.</p>

      <h2>Autres services</h2>
      <p>
        L’hébergement passe par Cloudflare. Les GIF peuvent être demandés à
        Tenor. Les suggestions de texte, si tu les utilises, passent par
        l’API Gemini de Google. Ces services reçoivent seulement ce qui est
        nécessaire à la fonction utilisée.
      </p>

      <h2>Durée, export et suppression</h2>
      <p>
        Le profil, les messages et les photos restent tant que le compte existe.
        Depuis ton profil, tu peux télécharger tes données en JSON et supprimer
        le compte. La suppression retire le profil et les données liées. Un
        blocage déjà posé sur ton adresse e-mail peut suivre un nouveau compte
        créé avec la même adresse.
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
