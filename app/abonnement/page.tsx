import { SUBSCRIPTION_PLANS } from "../../lib/profile-options";

export const metadata = {
  title: "Abonnement · PulseGay",
  robots: { index: false, follow: false },
};

export default function Abonnement() {
  return (
    <main className="privacy-sheet subscription-sheet">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Retour à l’espace en navigation native sur Sites. */}
      <a href="/espace?onglet=profil">← Mon profil PulseGay</a>
      <h1>Abonnement</h1>
      <p>
        PulseGay reste gratuit pour découvrir, discuter et participer aux chills.
        Les formules payantes débloquent le profil complet, les albums privés et
        le mode incognito.
      </p>
      <div className="subscription-plans">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <section key={plan.id} className={`subscription-plan${plan.id === "plus" ? " featured" : ""}`}>
            <h2>{plan.name}</h2>
            <p className="subscription-price">{plan.price}</p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            {plan.id === "free" ? (
              <span className="simple-button">Formule actuelle par défaut</span>
            ) : (
              <button type="button" className="button button-gradient" disabled>
                Paiement bientôt disponible
              </button>
            )}
          </section>
        ))}
      </div>
      <h2>Comment ça marche ?</h2>
      <p>
        Le paiement sécurisé par Stripe sera activé prochainement. En attendant,
        tu peux préparer ton profil : les informations restent enregistrées et
        s’afficheront dès que ton abonnement sera actif.
      </p>
      <p>
        Le mode incognito, les albums privés et les sections sensibles du profil
        sont réservés aux formules Pulse+ et Pulse Gold. Tu peux masquer ton
        statut en ligne dès maintenant, gratuitement.
      </p>
    </main>
  );
}
