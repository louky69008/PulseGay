import type { Metadata } from "next";
import { getChatGPTUser } from "./chatgpt-auth";
import { env } from "cloudflare:workers";
import { designerPreviewUnlocked, isSiteDesigner } from "./espace/owner";
import {
  SITE_DEFAULT_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  absoluteUrl,
  siteUrl,
} from "../lib/seo";
import { formatEuro, offersForTier, TIER_LABEL } from "../lib/pricing";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
  description: SITE_DEFAULT_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DEFAULT_DESCRIPTION,
    url: absoluteUrl("/"),
  },
};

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
  const designer =
    designerPreviewUnlocked(env) ||
    isSiteDesigner(user?.email, env.PULSEGAY_OWNER_EMAIL);
  const discoveryPath = "/espace?onglet=decouvrir";
  const entry = user || designer ? "/espace" : "/connexion";
  const discoveryEntry = user || designer ? discoveryPath : "/connexion";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl(),
        logo: absoluteUrl("/pulse-512.png"),
        description: SITE_DEFAULT_DESCRIPTION,
        email: "bykenzo@hotmail.fr",
        areaServed: "FR",
        audience: {
          "@type": "PeopleAudience",
          suggestedMinAge: 18,
        },
      },
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url: siteUrl(),
        description: SITE_DEFAULT_DESCRIPTION,
        inLanguage: "fr-FR",
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "À qui s’adresse PulseGay ?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Aux hommes gays et bis majeurs qui souhaitent partager des sorties et moments conviviaux en groupe.",
            },
          },
          {
            "@type": "Question",
            name: "Comment rejoindre une soirée After d’After ?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Connecte-toi, complète ton profil puis envoie une demande à l’hôte. Il peut l’accepter ou la refuser.",
            },
          },
          {
            "@type": "Question",
            name: "Quand l’adresse est-elle visible ?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "L’adresse privée est affichée aux participants acceptés uniquement.",
            },
          },
        ],
      },
    ],
  };
  return (
    <main className="site-shell" id="accueil">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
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
          <a href="/after-d-after">After d’After</a>
          <a href="/salons">Salons</a>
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
              Se connecter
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
          aria-label="Ambiance de sortie nocturne, lumière rose et violette"
        >
          <div className="hero-photo" />
          <div className="photo-glow" />
          <span className="art-stamp" aria-hidden="true">
            PulseGay ♡
          </span>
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
            Le Gratuit laisse découvrir et discuter sans plafond. Essentiel et
            Libre ajoutent filtres, discrétion et médias riches — paiement via Stripe.
          </p>
        </div>
        <div className="free-card">
          <div>
            <span className="free-tag">POUR COMMENCER</span>
            <h3>Gratuit</h3>
            <p>Profils, messages, chills et After d’After : utilisable tout de suite.</p>
            <ul className="plan-features">
              <li>Profils illimités à découvrir</li>
              <li>Messages texte illimités après match</li>
              <li>Publicités partenaires clairement identifiées</li>
              <li>Photos éphémères : 2 par jour (disparaissent 10 s après envoi)</li>
            </ul>
          </div>
          <a className="button button-outline" href={entry} target="_top">
            {designer ? "Voir l’aperçu" : "Rejoindre PulseGay"}
          </a>
        </div>
        <div className="price-grid">
          {(
            [
              {
                tier: "plus" as const,
                description: "Sans pub, avec filtres et discrétion.",
                features: [
                  "Tout le Gratuit, sans publicité",
                  "Filtres En ligne, Connexion récente et Âge",
                  "Profils complets : tribus, corps, santé, voyages",
                  "Mode Incognito et qui a vu mon profil",
                  "Messages vocaux et albums privés",
                  "Photos éphémères : 5 par jour",
                  "Accusés de lecture",
                ],
              },
              {
                tier: "gold" as const,
                description: "Tout Essentiel, avec le confort chat en plus.",
                features: [
                  "Photos éphémères illimitées",
                  "Annulation d’un envoi sous 24 h",
                  "Indicateur de frappe et traduction du chat",
                  "Confort maximal pour les échanges",
                ],
              },
            ] as const
          ).map((plan) => (
            <article className="price-card" key={plan.tier}>
              <div className="price-card-top">
                <div>
                  <h3>{TIER_LABEL[plan.tier]}</h3>
                  <p>{plan.description}</p>
                </div>
                <span>✦</span>
              </div>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <p>
                <a href="/abonnement">Payer sur /abonnement</a>
              </p>
              <div className="price-list">
                {offersForTier(plan.tier).map((offer) => (
                  <div key={offer.id}>
                    <span>{offer.label}</span>
                    <strong>{formatEuro(offer.amountCents)}</strong>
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
              Achat ponctuel pour mettre ton profil en tête de la découverte —
              prévu après l’ouverture des abonnements.
            </p>
          </div>
        </div>
        <p className="payment-notice">
          Paiement unique via Stripe sur{" "}
          <a href="/abonnement">/abonnement</a> (pas de renouvellement
          automatique). Le Gratuit reste utilisable sans carte.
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
            <summary>Peut-on payer un abonnement ?</summary>
            <p>
              Oui, sur /abonnement via Stripe (Essentiel / Libre). Le Gratuit
              suffit pour découvrir et discuter ; les formules payantes ajoutent
              filtres, discrétion et options avancées.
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
            <a href="/after-d-after">After d’After</a>
            <a href="/salons">Salons</a>
            <a href="/a-propos">À propos</a>
            <a href="/abonnement">Offres</a>
            <a href="/partenaires">Partenaires</a>
            <a href="/aide">Aide</a>
            <a href="/cgu">CGU</a>
            <a href="/confidentialite">Confidentialité</a>
            <a href="/mentions-legales">Mentions</a>
          </div>
        </div>
        <p className="footer-bottom">
          © {new Date().getFullYear()} PulseGay · Réservé aux 18 ans et plus.
        </p>
      </footer>
    </main>
  );
}
