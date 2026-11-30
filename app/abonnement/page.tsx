import { SUBSCRIPTION_PLANS } from "../../lib/profile-options";
import { offersForTier, formatEuro, TIER_LABEL, type PaidTier } from "../../lib/pricing";
import { CheckoutButton } from "./checkout-button";

export const metadata = {
  title: "Offres & abonnements",
  description:
    "Formules PulseGay : gratuit pour découvrir et discuter ; Essentiel et Libre pour filtres, discrétion et options avancées.",
  alternates: { canonical: "/abonnement" },
  robots: { index: true, follow: true },
};

export default async function Abonnement({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const paid = params.paid === "1";
  const cancel = params.cancel === "1";

  return (
    <main className="privacy-sheet subscription-sheet">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Retour à l’espace en navigation native sur Sites. */}
      <a href="/espace?onglet=profil">← Mon profil PulseGay</a>
      <h1>Abonnement</h1>
      {paid ? (
        <p className="checkout-banner ok">
          Paiement reçu. Ton offre s’active dès confirmation Stripe (quelques
          secondes). Recharge ton espace si besoin.
        </p>
      ) : null}
      {cancel ? (
        <p className="checkout-banner">Paiement annulé. Aucun débit.</p>
      ) : null}
      <p>
        Le Gratuit laisse découvrir les profils et discuter sans plafond de
        messages. Essentiel et Libre débloquent les filtres, le profil complet,
        les albums privés et le mode incognito.
      </p>
      <div className="subscription-plans">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <section
            key={plan.id}
            className={`subscription-plan${plan.id === "plus" ? " featured" : ""}`}
          >
            <h2>{plan.name}</h2>
            <p className="subscription-price">
              {plan.id === "free"
                ? plan.price
                : `À partir de ${formatEuro(offersForTier(plan.id as PaidTier)[0]!.amountCents)}`}
            </p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            {plan.id === "free" ? (
              <span className="simple-button">Formule actuelle par défaut</span>
            ) : (
              <div className="offer-list">
                {offersForTier(plan.id as PaidTier).map((offer) => (
                  <div className="offer-row" key={offer.id}>
                    <span>
                      {offer.label} · <strong>{formatEuro(offer.amountCents)}</strong>
                    </span>
                    <CheckoutButton
                      offerId={offer.id}
                      label={`Prendre ${TIER_LABEL[offer.tier]}`}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
      <h2>Comment ça marche ?</h2>
      <p>
        Paiement unique via Stripe (pas de renouvellement automatique). La durée
        choisie s’ajoute à ton accès. Sans clé Stripe configurée, les boutons
        renvoient une erreur explicite.
      </p>
      <p>
        Le mode incognito, les albums privés et les sections sensibles du profil
        sont réservés aux formules Essentiel et Libre.
      </p>
    </main>
  );
}
