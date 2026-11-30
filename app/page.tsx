import { chatGPTSignInPath, getChatGPTUser } from "./chatgpt-auth";
import { env } from "cloudflare:workers";
import { isSiteDesigner } from "./espace/owner";

const formats = [
  {
    icon: "♫",
    title: "Sorties & soirées",
    text: "Un verre ou une piste de danse à découvrir ensemble.",
  },
  {
    icon: "☀",
    title: "Rencontres tranquilles",
    text: "Un café ou un brunch sans pression.",
  },
  {
    icon: "✿",
    title: "Culture & découvertes",
    text: "Expo, cinéma, balade : trouve ton monde.",
  },
  {
    icon: "✦",
    title: "Plans spontanés",
    text: "Une idée pour ce soir ? Réunis ton groupe.",
  },
];

export default async function Home() {
  const user = await getChatGPTUser();
  const designer = isSiteDesigner(user?.email, env.PULSEGAY_OWNER_EMAIL);
  const entry = user ? "/espace" : "/connexion";
  const discoveryPath = "/espace?onglet=decouvrir";
  const discoveryEntry = user
    ? discoveryPath
    : "/connexion";
  return (
    <main className="site-shell" id="accueil">
      <header className="site-header wrap">
        <a className="brand" href="#accueil">
          <span className="brand-symbol">♥</span>
          <span>
            Pulse<span>Gay</span>
            <small>Meet · Chill · Belong</small>
          </span>
        </a>
        <nav className="desktop-nav" aria-label="Navigation principale">
          <a className="active" href="#accueil">
            Accueil
          </a>
          <a href={discoveryEntry} target="_top">
            Découvrir
          </a>
          <a href="#chills">After d’After</a>
          <a href="#communaute">Communauté</a>
          <a href="#premium">Premium</a>
        </nav>
        <div className="header-actions">
          <a
            className="button button-outline button-small"
            href={entry}
            target="_top"
          >
            {designer ? "Aperçu du site" : "Connexion"}
          </a>
          {!designer && <a
            className="button button-gradient button-small"
            href="/inscription"
            target="_top"
          >
            S’inscrire
          </a>}
        </div>
      </header>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-spark" aria-hidden="true">
              ✦
            </span>{" "}
            Communauté gay et bi · 18+
          </p>
          <h1 id="hero-title">
            After d’After
            <br />
            <span>entre mecs</span>
          </h1>
          <p className="hero-lede">
            Propose un apéro, une soirée ou une sortie et retrouve d’autres
            hommes gays et bis autour d’une envie commune.
          </p>
          <ul className="benefit-list">
            {[
              "Des After d’After en petit groupe, à ton rythme",
              "Une communauté gay & bi bienveillante",
              "Des sorties qui passent de l’écran à la vraie vie",
              "L’adresse partagée après validation par l’hôte",
            ].map((text, i) => (
              <li key={text}>
                <span className="benefit-icon">{["✦", "♥", "✧", "✓"][i]}</span>
                {text}
              </li>
            ))}
          </ul>
          <div className="hero-actions">
            <a
              className="button button-gradient button-large"
              href="/inscription"
              target="_top"
            >
              {designer ? "Ouvrir l’aperçu" : "Créer un compte"}{" "}
              <span aria-hidden="true">→</span>
            </a>
            <a
              className="button button-outline button-large"
              href={discoveryEntry}
              target="_top"
            >
              Découvrir l’app
            </a>
          </div>
          <p className="hero-note">
            {designer
              ? "Aperçu réservé au concepteur avec des exemples fictifs."
              : "Réservé aux adultes de 18 ans et plus. Inscription gratuite."}
          </p>
        </div>
        <div
          className="hero-art"
          role="img"
          aria-label="Téléphone PulseGay — Neon Orbital"
        >
          {/* Une seule photo Accueil : téléphone Neon Orbital */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero-phone-only"
            src="/accueil/neon-orbital-v3-phone.jpg"
            alt=""
            width={560}
            height={640}
          />
        </div>
      </section>
      <section className="intro-strip wrap" id="communaute">
        <div>
          <span className="strip-icon">✦</span>
          <p>
            <strong>Des idées de sorties</strong>
            <small>Propose ou rejoins une soirée After d’After selon tes envies.</small>
          </p>
        </div>
        <div>
          <span className="strip-icon">◎</span>
          <p>
            <strong>Des groupes à taille humaine</strong>
            <small>Échange avec l’hôte avant le rendez-vous.</small>
          </p>
        </div>
        <div>
          <span className="strip-icon">⌁</span>
          <p>
            <strong>Un cadre clair</strong>
            <small>
              L’hôte valide les demandes avant de partager l’adresse.
            </small>
          </p>
        </div>
      </section>
      <section className="section wrap" id="decouvrir">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DÉCOUVRIR PULSEGAY</p>
            <h2>
              Ton prochain bon moment <span>commence ici.</span>
            </h2>
          </div>
          <p>
            Choisis un salon, publie une annonce After d’After ou retrouve des adultes qui ont la
            même envie que toi.
          </p>
        </div>
        <div className="format-grid" id="chills">
          {formats.map((f, i) => (
            <article className="format-card" key={f.title}>
              <div className={`format-icon format-icon-${i}`}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
              <a href={entry} target="_top">
                Explorer After d’After <span aria-hidden="true">↗</span>
              </a>
            </article>
          ))}
        </div>
      </section>
      <section className="how-section">
        <div className="wrap how-inner">
          <div>
            <p className="eyebrow">SIMPLE COMME BONJOUR</p>
            <h2>
              De « on sort ? »<br />à <span>on y va.</span>
            </h2>
            <p className="muted-copy">
              Une expérience pensée pour passer du virtuel au réel, sans
              précipitation.
            </p>
          </div>
          <ol className="steps">
            <li>
              <span>01</span>
              <div>
                <h3>Crée ton profil</h3>
                <p>Présente-toi en quelques mots et indique ta ville.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Trouve ou propose un After d’After</h3>
                <p>Choisis une sortie en groupe, ou lance ta propre idée.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Discute et retrouve le groupe</h3>
                <p>
                  Échange avec l’hôte dès ta candidature. Tu reçois les détails
                  du lieu une fois ta demande acceptée.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>
      <section className="section wrap pricing" id="premium">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PREMIUM</p>
            <h2>
              Choisis ton <span>rythme.</span>
            </h2>
          </div>
          <p>
            Au lancement, Essentiel et Libre sont offerts. Les prix barrés sont
            les tarifs prévus : ils reviendront par paliers, jusqu’au plein tarif.
          </p>
        </div>
        <div className="free-card">
          <div>
            <span className="free-tag">POUR COMMENCER</span>
            <h3>Gratuit</h3>
            <p>Découvre les salons et les annonces After d’After disponibles.</p>
            <ul className="plan-features">
              <li>50 profils maximum, actifs puis connexions récentes</li>
              <li>Sans sélection En ligne, Connexion récente ou Âge</li>
              <li>Publicités partenaires clairement identifiées</li>
              <li>Photos éphémères : 2 par jour (disparaissent 10 s après envoi)</li>
            </ul>
          </div>
          <a className="button button-outline" href={entry} target="_top">
            {designer ? "Voir l’aperçu" : "Rejoindre PulseGay"}
          </a>
        </div>
        <div className="price-grid">
          {[
            {
              name: "Essentiel",
              description: "Plus de profils à découvrir, sans publicité.",
              features: [
                "Profils complets : tribus, corps, santé, voyages",
                "Jusqu’à 200 profils à proximité",
                "Filtres En ligne, Connexion récente et Âge",
                "1 message dans chaque discussion avec match",
                "Photos éphémères : 5 par jour (disparaissent 10 s après envoi)",
                "Accusés de lecture des messages",
                "Phrases personnelles à enregistrer",
              ],
              prices: ["3,99 €", "9,99 €", "24,99 €", "79,99 €"],
            },
            {
              name: "Libre",
              description:
                "Les avantages de l’Essentiel, avec davantage de discrétion.",
              features: [
                "Mode Incognito et visiteurs du profil",
                "Profils et photos éphémères illimités",
                "Annulation d’un envoi sous 24 h",
                "Indicateur de frappe et traduction du chat",
                "Photos de profil permanents",
              ],
              prices: ["7,99 €", "19,99 €", "49,99 €", "149,99 €"],
            },
          ].map((plan) => (
            <article className="price-card" key={plan.name}>
              <div className="price-card-top">
                <div>
                  <h3>{plan.name}</h3>
                  <p>{plan.description}</p>
                </div>
                <span>✦</span>
              </div>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <p><s>Plein tarif</s> · offert au lancement</p>
              <div className="price-list">
                {plan.prices.map((price, i) => (
                  <div key={i}>
                    <span>{["24 heures", "1 mois", "3 mois", "1 an"][i]}</span>
                    <strong><s>{price}</s></strong>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
        <div className="boost-callout">
          <div className="boost-icon">↗</div>
          <div>
            <h3>Boost</h3>
            <p>
              Un achat ponctuel prévu pour mettre ton profil en tête de la
              grille de découverte. Son prix sera barré lui aussi pendant
              l’offre de lancement.
            </p>
          </div>
        </div>
        <p className="payment-notice">
          <strong>Lancement : tout est offert.</strong> Les montants barrés ne
          sont pas encaissés. Ils remonteront ensuite jusqu’à ces prix pleins.
        </p>
      </section>
      <section className="section wrap install" id="installer">
        <div>
          <p className="eyebrow">SUR TON TÉLÉPHONE</p>
          <h2>
            PulseGay, <span>toujours à portée de main.</span>
          </h2>
          <p>
            Ajoute ce site à ton écran d’accueil pour le retrouver comme une
            application.
          </p>
        </div>
        <div className="install-cards">
          <div>
            <strong>Sur iPhone · Safari</strong>
            <p>
              Ouvre le menu Partager, puis choisis « Sur l’écran d’accueil » et
              confirme.
            </p>
          </div>
          <div>
            <strong>Sur Android · Chrome</strong>
            <p>
              Ouvre le menu ⋮, puis choisis « Ajouter à l’écran d’accueil » ou «
              Installer l’application ».
            </p>
          </div>
        </div>
      </section>
      <section className="section wrap faq">
        <div className="section-heading">
          <div>
            <p className="eyebrow">QUESTIONS FRÉQUENTES</p>
            <h2>
              Tout ce qu’il faut <span>savoir.</span>
            </h2>
          </div>
        </div>
        <div className="faq-list">
          <details>
            <summary>À qui s’adresse PulseGay ?</summary>
            <p>
              Aux hommes gays et bis majeurs qui souhaitent partager des sorties
              et moments conviviaux en groupe.
            </p>
          </details>
          <details>
            <summary>Comment rejoindre une soirée After d’After ?</summary>
            <p>
              Connecte-toi, complète ton profil puis envoie une demande à
              l’hôte. Il peut l’accepter ou la refuser.
            </p>
          </details>
          <details>
            <summary>Quand l’adresse est-elle visible ?</summary>
            <p>
              L’adresse privée est affichée aux participants acceptés
              uniquement.
            </p>
          </details>
          <details>
            <summary>Peut-on déjà payer un abonnement ?</summary>
            <p>
              Non. Les paiements ne sont pas activés. Les tarifs sont affichés
              pour information.
            </p>
          </details>
        </div>
      </section>
      <footer className="footer">
        <div className="wrap footer-inner">
          <a className="brand" href="#accueil">
            <span className="brand-symbol">♥</span>
            <span>
              Pulse<span>Gay</span>
            </span>
          </a>
          <p>Des moments vrais, à vivre ensemble.</p>
          <div>
            <a href={discoveryEntry} target="_top">
              Découvrir
            </a>
            <a href="#premium">Offres</a>
            <a href="#installer">Installer</a>
            <a href="/confidentialite">Confidentialité</a>
          </div>
        </div>
        <p className="footer-bottom">
          © {new Date().getFullYear()} PulseGay · Réservé aux 18 ans et plus.
        </p>
      </footer>
    </main>
  );
}
