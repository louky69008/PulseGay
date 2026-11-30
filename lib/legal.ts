/** Identité éditeur — à compléter avant ouverture publique (adresse + statut). */

export const LEGAL = {
  editorName: "Loïc Deloison",
  editorEmail: "bykenzo@hotmail.fr",
  /**
   * À REMPLIR PAR LOÏC — adresse postale complète du responsable de publication.
   * Ex. : "12 rue Exemple, 75000 Paris, France"
   * Tant que vide, les mentions affichent « sur demande par e-mail ».
   */
  editorAddress: "",
  /** Ex. « Entrepreneur individuel », « SAS … », etc. */
  editorStatus: "Personne physique",
  hostName: "Cloudflare, Inc.",
  hostAddress: "101 Townsend Street, San Francisco, CA 94107, États-Unis",
  hostWebsite: "https://www.cloudflare.com",
} as const;

export function legalIsComplete() {
  return Boolean(LEGAL.editorAddress.trim() && LEGAL.editorStatus.trim() && LEGAL.editorName.trim());
}

/** Durées de conservation affichées (politique produit). */
export const RETENTION = {
  account: "Tant que le compte est actif. Suppression à ta demande ou après 24 mois d’inactivité sans connexion.",
  messages: "Conservés tant que le compte existe ; effacés avec la suppression du compte (sauf obligations légales).",
  reports: "Signalements : jusqu’à 12 mois après clôture, pour la modération et la défense en justice.",
  authAttempts: "Tentatives de connexion / quotas : 1 heure maximum.",
  emailBlocks: "Blocages d’adresse e-mail : conservés après suppression du compte cible pour empêcher une réinscription immédiate (hash, pas l’e-mail en clair).",
  logs: "Journaux techniques Cloudflare : selon la politique de l’hébergeur (typiquement quelques jours).",
} as const;
