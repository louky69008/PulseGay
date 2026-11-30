import Link from "next/link";
import { LEGAL } from "../../lib/legal";
import {
  PRICE_OFFERS,
  TIER_LABEL,
  formatEuro,
  type PaidTier,
} from "../../lib/pricing";

export const metadata = {
  title: "Conditions d’utilisation",
  description:
    "Conditions générales d’utilisation de PulseGay : inscription 18+, offres, paiements Stripe, modération, rétractation et contact.",
  alternates: { canonical: "/cgu" },
  robots: { index: true, follow: true },
};

const EFFECTIVE = "30 novembre 2026";

function priceRows(tier: PaidTier) {
  return PRICE_OFFERS.filter((o) => o.tier === tier);
}

export default function Conditions() {
  const addressLine = LEGAL.editorAddress.trim()
    ? LEGAL.editorAddress
    : `sur demande à ${LEGAL.editorEmail}`;

  return (
    <main className="privacy-sheet">
      <Link href="/">← Accueil PulseGay</Link>
      <h1>Conditions générales d’utilisation</h1>
      <p>
        Version en vigueur au {EFFECTIVE}. En créant un compte ou en utilisant
        PulseGay, tu acceptes les présentes CGU et la{" "}
        <Link href="/confidentialite">notice de confidentialité</Link>.
      </p>

      <h2>1. Éditeur et objet</h2>
      <p>
        Le service PulseGay (« le Service ») est édité par{" "}
        <strong>{LEGAL.editorName}</strong>, {LEGAL.editorStatus.toLowerCase()},
        responsable de la publication, joignable à{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>
        {" — "}
        adresse : {addressLine}. Hébergeur : {LEGAL.hostName},{" "}
        {LEGAL.hostAddress} ({LEGAL.hostWebsite}).
      </p>
      <p>
        PulseGay est une plateforme en ligne destinée aux adultes (18+) qui
        souhaitent créer un profil, découvrir d’autres membres, échanger par
        messagerie, rejoindre des salons thématiques et organiser ou rejoindre
        des sorties / soirées « After d’After ». Le Service ne garantit aucune
        rencontre et n’organise pas les rendez-vous hors ligne.
      </p>
      <p>
        Toute activité de racolage, de prostitution ou de proxénétisme via le
        Service est strictement interdite.
      </p>

      <h2>2. Acceptation</h2>
      <p>
        L’inscription (case d’acceptation ou poursuite d’utilisation après
        affichage des CGU) formalise un contrat entre toi et l’éditeur. Sans
        acceptation des CGU et de la notice de confidentialité, tu ne peux pas
        utiliser le Service.
      </p>

      <h2>3. Modification des CGU</h2>
      <p>
        L’éditeur peut modifier les CGU. La nouvelle version entre en vigueur 15
        jours après sa mise en ligne, avec information sur le site et, dans la
        mesure du possible, par e-mail aux comptes actifs. La poursuite
        d’utilisation après ce délai vaut acceptation. En cas de refus, tu peux
        supprimer ton compte ; l’accès au Service cesse alors.
      </p>

      <h2>4. Inscription et accès</h2>
      <h3>4.1 Conditions</h3>
      <p>Tu dois cumulativement :</p>
      <ul>
        <li>avoir au moins 18 ans à l’inscription ;</li>
        <li>fournir une date de naissance exacte ;</li>
        <li>utiliser une adresse e-mail qui t’appartient ;</li>
        <li>accepter les présentes CGU et la notice de confidentialité ;</li>
        <li>
          confirmer ton e-mail lorsque la vérification est exigée (production).
        </li>
      </ul>
      <h3>4.2 Majorité</h3>
      <p>
        Un écran d’âge (age-gate) et la date de naissance déclarée servent à
        restreindre l’accès aux majeurs. L’éditeur peut demander des éléments
        complémentaires (photo avec date, pièce d’identité partiellement
        masquée, etc.) et suspendre ou fermer un compte en cas de doute ou de
        fausse déclaration. Tu t’engages à ne pas laisser un mineur accéder à ton
        compte ni à partager le contenu du Service avec des mineurs.
      </p>
      <h3>4.3 Identifiants</h3>
      <p>
        Identifiants et mot de passe sont personnels. Tu es responsable de leur
        confidentialité. Signale immédiatement tout accès non autorisé à{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>.
      </p>

      <h2>5. Durée et fin du contrat</h2>
      <p>
        Le contrat commence à l’inscription complète, pour une durée
        indéterminée. Tu peux supprimer ton compte depuis ton profil. L’éditeur
        peut suspendre ou fermer un compte en cas de violation des CGU, de
        fraude, d’escroquerie ou d’infraction, après mise en demeure de 48 h
        lorsque la situation le permet (sauf urgence ou contenu illégal grave).
      </p>
      <p>
        Le contrat prend fin automatiquement en cas de refus d’une nouvelle
        version des CGU, ou après 24 mois sans connexion (archivage / clôture
        selon la notice de confidentialité).
      </p>

      <h2>6. Services gratuits et payants</h2>
      <h3>6.1 Gratuit</h3>
      <p>
        L’inscription est gratuite. Le plan Gratuit permet notamment : création
        de profil, découverte des profils sans plafond de consultation,
        messages texte après match sans plafond, likes, chills / After d’After,
        avec publicités partenaires clairement identifiées et un quota limité de
        photos éphémères.
      </p>
      <h3>6.2 Essentiel et Libre</h3>
      <p>
        Les formules payantes <strong>Essentiel</strong> et{" "}
        <strong>Libre</strong> débloquent des options avancées (filtres,
        discrétion / incognito, albums privés, médias riches, etc.) selon la
        grille affichée sur le site. Paiement unique via Stripe, sans
        renouvellement automatique : la durée choisie s’ajoute à ton accès.
      </p>
      <p>Grille indicative TTC (euros) — source : page /abonnement :</p>
      <ul>
        {(["plus", "gold"] as const).flatMap((tier) =>
          priceRows(tier).map((offer) => (
            <li key={offer.id}>
              {TIER_LABEL[tier]} — {offer.label} : {formatEuro(offer.amountCents)}{" "}
              TTC
            </li>
          )),
        )}
      </ul>
      <p>
        Les tarifs peuvent être modifiés avec un préavis de 15 jours. Les achats
        après modification valent acceptation des nouveaux tarifs. Un « Boost »
        ponctuel pourra être proposé séparément ; tant qu’il n’est pas en vente,
        il n’est pas facturable.
      </p>
      <h3>6.3 Paiement</h3>
      <p>
        Le paiement est traité par Stripe. Le relevé peut mentionner Stripe /
        PulseGay selon la configuration du compte marchand. Aucun encaissement
        n’a lieu si les clés Stripe ne sont pas configurées côté hébergeur.
      </p>

      <h2>7. After d’After et salons</h2>
      <p>
        Les annonces de soirée / sortie sont publiées par des membres. L’adresse
        précise n’est visible qu’après acceptation par l’hôte. Une candidature,
        un like, une présence en salon ou une acceptation ne valent jamais
        consentement à une pratique ou à une rencontre. Chacun peut refuser,
        bloquer ou signaler.
      </p>

      <h2>8. Obligations des utilisateurs</h2>
      <p>Tu t’engages notamment à :</p>
      <ul>
        <li>fournir des informations exactes et à jour ;</li>
        <li>rester courtois ; ne pas harceler, menacer ni usurper d’identité ;</li>
        <li>
          ne pas publier de contenu illégal (diffamation, discrimination, haine,
          apologie du terrorisme, pornographie impliquant des mineurs, etc.) ;
        </li>
        <li>ne jamais mettre en ligne d’images ou données concernant des mineurs ;</li>
        <li>
          ne pas utiliser le Service à des fins commerciales, de spam, de
          racolage, de prostitution ou de proxénétisme ;
        </li>
        <li>
          ne pas scrappeur, extraire en masse ni perturber le fonctionnement du
          Service ;
        </li>
        <li>
          respecter la vie privée des autres (ne pas diffuser hors plateforme
          leurs messages, photos ou coordonnées).
        </li>
      </ul>
      <p>
        En cas de manquement, l’éditeur peut retirer le contenu, suspendre ou
        fermer le compte, et le cas échéant saisir les autorités (notamment
        proxénétisme, pédocriminalité).
      </p>

      <h2>9. Signalements et modération</h2>
      <p>
        Tu peux signaler un profil, une annonce ou un message depuis le Service
        ou par e-mail à{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>{" "}
        (pseudo, URL ou identifiant, motif). Les contenus illicites ou
        contraires aux CGU peuvent être retirés. Signale immédiatement tout
        compte suspecté d’appartenir à un mineur.
      </p>

      <h2>10. Données personnelles</h2>
      <p>
        Le traitement des données est décrit dans la{" "}
        <Link href="/confidentialite">notice de confidentialité</Link>, qui
        fait partie intégrante des présentes CGU. Tu peux exporter ou supprimer
        tes données depuis ton profil, sous réserve des obligations légales de
        conservation.
      </p>

      <h2>11. Propriété intellectuelle</h2>
      <p>
        La structure, le design, les textes éditoriaux et éléments graphiques du
        Service (hors contenus utilisateurs) appartiennent à l’éditeur. Toute
        reproduction non autorisée est interdite.
      </p>
      <p>
        Tu accordes à l’éditeur une licence non exclusive, gratuite,
        transférable, pour le monde entier, pendant la durée de ton compte, afin
        d’héberger, afficher, reformater et diffuser les contenus que tu
        publies (textes, photos, vidéos) pour le fonctionnement et la promotion
        du Service. Tu garantis détenir les droits nécessaires et l’autorisation
        des personnes représentées. Cette licence cesse à la suppression
        définitive du compte, sous réserve des copies de sauvegarde techniques
        temporaires.
      </p>

      <h2>12. Responsabilité</h2>
      <p>
        L’éditeur n’est pas partie aux relations entre membres et n’est pas
        responsable des rencontres physiques, ni de l’exactitude des profils. Le
        Service est fourni « en l’état » ; aucune disponibilité ininterrompue
        n’est garantie. Dans les limites permises par la loi, sont exclus les
        dommages indirects, pertes de données ou d’opportunité. Rien dans les
        présentes n’exclut la responsabilité en cas de faute lourde ou dol, ni
        les droits impératifs du consommateur.
      </p>

      <h2>13. Liens tiers</h2>
      <p>
        Les liens vers des sites tiers (carte, réseaux, prestataires) relèvent
        de leurs propres conditions. L’éditeur n’est pas responsable de leur
        contenu.
      </p>

      <h2>14. Droit de rétractation (services payants)</h2>
      <p>
        Conformément aux articles L.221-18 et suivants du Code de la
        consommation, tu disposes de 14 jours à compter de l’achat d’une formule
        payante pour te rétracter, sans motif, par déclaration claire envoyée à{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>
        {LEGAL.editorAddress.trim()
          ? ` ou par courrier à ${LEGAL.editorAddress}`
          : " (ou à l’adresse postale communiquée sur demande)"}
        .
      </p>
      <p>
        Tu peux utiliser immédiatement l’offre payante après paiement. Si tu
        l’utilises avant la fin du délai de 14 jours, le remboursement peut être
        diminué au prorata des jours écoulés depuis la première utilisation ;
        tout jour commencé est dû. Le remboursement intervient sous 14 jours
        après réception de la demande, via le moyen de paiement initial lorsque
        c’est possible.
      </p>

      <h2>15. Force majeure</h2>
      <p>
        Aucune partie n’est responsable d’un manquement dû à un événement
        extérieur imprévisible et irrésistible (catastrophe, panne d’un
        prestataire critique hors contrôle raisonnable, décision
        administrative, etc.).
      </p>

      <h2>16. Divisibilité</h2>
      <p>
        Si une clause est déclarée nulle, les autres restent en vigueur dans la
        mesure permise par la loi.
      </p>

      <h2>17. Droit applicable et litiges</h2>
      <p>Les présentes CGU sont soumises au droit français.</p>
      <p>
        En cas de litige, cherche d’abord une solution amiable en écrivant à{" "}
        <a href={`mailto:${LEGAL.editorEmail}`}>{LEGAL.editorEmail}</a>. Tu
        peux ensuite recourir à un médiateur de la consommation (après
        réclamation écrite préalable) et/ou à la plateforme européenne de
        règlement en ligne des litiges :{" "}
        <a
          href="https://consumer-redress.ec.europa.eu/index_fr"
          rel="noopener noreferrer"
          target="_blank"
        >
          consumer-redress.ec.europa.eu
        </a>
        .{" "}
        <em>
          Médiateur désigné : à compléter par l’éditeur lorsqu’une adhésion
          médiation est active.
        </em>
      </p>
      <p>
        À défaut d’accord amiable, les tribunaux français sont compétents, sous
        réserve des règles impératives de compétence protectrices du
        consommateur.
      </p>

      <p>
        <Link href="/mentions-legales">Mentions légales</Link>
        {" · "}
        <Link href="/confidentialite">Confidentialité</Link>
        {" · "}
        <Link href="/abonnement">Abonnements</Link>
      </p>
    </main>
  );
}
