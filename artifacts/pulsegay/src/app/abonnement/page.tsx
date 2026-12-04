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
            <p className="subscription-price">
              {plan.id === "free" ? plan.price : <><s>{plan.price}</s> · offert au lancement</>}
            </p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            {plan.id === "free" ? (
              <span className="simple-button">Formule actuelle par défaut</span>
            ) : (
              <button type="button" className="button button-gradient" disabled>
                Offert au lancement
              </button>
            )}
          </section>
        ))}
      </div>
      <h2>Comment ça marche ?</h2>
      <p>
        Au lancement, Essentiel et Libre sont offerts. Les prix barrés sont les
        tarifs prévus : ils reviendront par paliers, jusqu’au plein tarif. Rien
        n’est encaissé tant que le paiement n’est pas ouvert.
      </p>
      <p>
        Le mode incognito, les albums privés et les sections sensibles du profil
        sont réservés aux formules Essentiel et Libre. Tu peux masquer ton
        statut en ligne dès maintenant, gratuitement.
      </p>
    </main>
  );
}
