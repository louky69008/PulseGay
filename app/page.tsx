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
import { FREE_DISCOVERY_QUOTA } from "../lib/subscriptions";

/** Aligné sur le bandeau salons de l’app (Accueil n’importe pas le composant client). */
const HOME_SALONS = [
  {
    id: "general",
    label: "Pulse",
    sub: "Gay / Bi / Hétéro",
    image: "/salons/general.svg",
  },
  {
    id: "pompeurs",
    label: "Les suceurs",
    sub: "Pompeurs",
    image: "/salons/pompeurs.svg",
  },
  {
    id: "trans-trav",
    label: "Trans / Trav",
    sub: "Salon dédié",
    image: "/salons/trans-trav.svg",
  },
  {
    id: "after",
    label: "After d’After",
    sub: "Soirées appart",
    image: "/salons/after.svg",
  },
] as const;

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

export default async function Home() {
  const user = await getChatGPTUser();
  const designer =
    designerPreviewUnlocked(env) ||
    isSiteDesigner(user?.email, env.PULSEGAY_OWNER_EMAIL);
  const entry = user || designer ? "/espace" : "/connexion";
  const afterEntry = user || designer ? "/espace?onglet=after" : "/connexion";
  const salonEntry = (id: string) =>
    user || designer
      ? id === "after"
        ? "/espace?onglet=after"
        : `/espace?onglet=profils&salon=${encodeURIComponent(id)}`
      : "/connexion";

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

      {/* FULL VIEWPORT edge-to-edge — aussi sous/au-dessus du logo */}
      <section
        className="hero-stage"
        aria-label="Visuel Accueil bandeaux et téléphone"
      >
        {/* LOCK: bande 3 couleurs gauche — ne pas retirer */}
        <div className="hero-band hero-band--left" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/accueil/neon-orbital-v3-bands.jpg"
            alt=""
            width={380}
            height={420}
          />
        </div>
        {/* LOCK: bande droite — ne pas retirer */}
        <div className="hero-band hero-band--right" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="hero-phone-full"
          src="/accueil/neon-orbital-v3-phone.jpg"
          alt=""
          width={560}
          height={640}
        />
        <header className="site-header site-header--on-stage">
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
            <a href="#salons">Salons</a>
            <a href="#after">After d’After</a>
            <a href="#premium">Offres</a>
          </nav>
          <div className="header-actions">
            <a
              className="button button-outline button-small"
              href={entry}
              target="_top"
            >
              {designer ? "Aperçu" : "Connexion"}
            </a>
            {!designer && (
              <a
                className="button button-gradient button-small"
                href="/inscription"
                target="_top"
              >
                S’inscrire
              </a>
            )}
          </div>
        </header>
      </section>

      {/* Ancien Accueil — copy + CTAs (bas intact) */}
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-spark" aria-hidden="true">
              ✦
            </span>{" "}
            Communauté gay et bi · 18+
          </p>
          <h1 id="hero-title">
            Pulse<span>Gay</span>
          </h1>
          {/* LOCK: petite bande Afterline Eleven sous titre — ne pas retirer */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero-title-band"
            src="/accueil/afterline-title-band.png"
            alt=""
            width={1280}
            height={40}
          />
          <p className="hero-lede">
            Salons thématiques, profils et After d’After — entre mecs, à ton
            rythme.
          </p>
          <div className="hero-actions">
            <a
              className="button button-gradient button-large"
              href={designer ? entry : "/inscription"}
              target="_top"
            >
              {designer ? "Ouvrir l’aperçu" : "Créer un compte"}{" "}
              <span aria-hidden="true">→</span>
            </a>
            <a
              className="button button-outline button-large"
              href={entry}
              target="_top"
            >
              {designer ? "Espace" : "Se connecter"}
            </a>
          </div>
          <p className="hero-note">
            {designer
              ? "Aperçu concepteur · données fictives."
              : "18+ · inscription gratuite · paiement Stripe optionnel."}
          </p>
        </div>
      </section>

      <section className="section wrap" id="salons">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SALONS</p>
            <h2>
              Plusieurs ambiances. <span>Une connexion claire.</span>
            </h2>
          </div>
          <p>
            PulseGay réunit plusieurs salons : le général Pulse Gay / Bi, Trans,
            Trav, Pompeurs (Les suceurs) et After d’After. Tu choisis où tu
            apparais — et tu restes visible seulement là.
          </p>
        </div>
        <div className="home-salon-pitch">
          <p>
            <strong>En Gratuit, un salon à la fois.</strong> Dès que tu te
            connectes à un salon, tu es déconnecté des autres. Simple, net, sans
            profil fantôme ailleurs.
          </p>
          <p>
            <strong>Envie d’être partout ?</strong> L’option payante multi-salons
            (Essentiel / Libre) te laisse rester visible dans plusieurs salons en
            même temps.
          </p>
        </div>
        <div className="format-grid home-salon-grid">
          {HOME_SALONS.map((tile) => (
            <article className="format-card home-salon-card" key={tile.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="home-salon-thumb"
                src={tile.image}
                alt=""
                width={56}
                height={56}
              />
              <h3>{tile.label}</h3>
              <p>{tile.sub}</p>
              <a href={salonEntry(tile.id)} target="_top">
                Entrer <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="section wrap" id="after">
        <div className="section-heading">
          <div>
            <p className="eyebrow">AFTER D’AFTER</p>
            <h2>
              De l’annonce <span>au groupe.</span>
            </h2>
          </div>
          <p>
            Propose ou rejoins une soirée en appart. L’hôte valide ; l’adresse
            reste privée jusqu’à acceptation.
          </p>
        </div>
        <ol className="steps home-after-steps">
          <li>
            <span>01</span>
            <div>
              <h3>Profil</h3>
              <p>Pseudo, ville, intentions claires.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>Annonce ou demande</h3>
              <p>Publie une soirée ou candidate chez un hôte.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>Validation</h3>
              <p>Adresse visible seulement si tu es accepté.</p>
            </div>
          </li>
        </ol>
        <p className="hero-actions">
          <a className="button button-gradient" href={afterEntry} target="_top">
            Voir After d’After
          </a>
          <a className="button button-outline" href="/after-d-after">
            En savoir plus
          </a>
        </p>
      </section>

      <section className="section wrap pricing" id="premium">
        <div className="section-heading">
          <div>
            <p className="eyebrow">OFFRES</p>
            <h2>
              Gratuit, Essentiel, <span>Libre.</span>
            </h2>
          </div>
          <p>
            Gratuit : découverte avec quota (~{FREE_DISCOVERY_QUOTA} profils /
            24&nbsp;h) + chat. Essentiel et Libre débloquent filtres, discrétion
            et médias — paiement unique Stripe.
          </p>
        </div>
        <div className="free-card">
          <div>
            <span className="free-tag">POUR COMMENCER</span>
            <h3>Gratuit</h3>
            <p>Découverte limitée, messages et After : utilisable tout de suite.</p>
            <ul className="plan-features">
              <li>
                ~{FREE_DISCOVERY_QUOTA} profils par fenêtre de 24&nbsp;h, puis
                reset (payant = illimité)
              </li>
              <li>Messages texte illimités après match</li>
              <li>1 salon thématique à la fois</li>
              <li>Publicités partenaires identifiées</li>
              <li>Photos éphémères : 2 / jour</li>
            </ul>
          </div>
          <a className="button button-outline" href={entry} target="_top">
            {designer ? "Voir l’aperçu" : "Rejoindre"}
          </a>
        </div>
        <div className="price-grid">
          {(
            [
              {
                tier: "plus" as const,
                description: "Sans pub, filtres et discrétion.",
                features: [
                  "Découverte illimitée, sans publicité",
                  "Multi-salons",
                  "Filtres En ligne, Récents, Âge",
                  "Incognito et visiteurs du profil",
                  "Vocaux, albums privés, profils complets",
                  "Photos éphémères : 5 / jour",
                ],
              },
              {
                tier: "gold" as const,
                description: "Tout Essentiel + confort chat.",
                features: [
                  "Photos éphémères illimitées",
                  "Annulation d’envoi sous 24 h",
                  "Indicateur de frappe et traduction",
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
        <p className="payment-notice">
          Paiement unique via Stripe sur{" "}
          <a href="/abonnement">/abonnement</a> (pas de renouvellement
          automatique). Le Gratuit reste utilisable sans carte.
        </p>
      </section>

      <section className="section wrap faq">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2>
              Questions <span>fréquentes.</span>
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
              suffit pour démarrer (quota découverte + chat) ; le payant
              débloque filtres, discrétion et options avancées.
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
