export const IDENTITY_OPTIONS = [
  { value: "gay", label: "Gay" },
  { value: "bi", label: "Bi" },
  { value: "hetero", label: "Hétéro" },
  { value: "queer", label: "Queer" },
  { value: "pan", label: "Pan" },
  { value: "asexuel", label: "Asexuel" },
  { value: "trans", label: "Trans" },
  { value: "trav", label: "Trav" },
  { value: "curieux", label: "Curieux" },
  { value: "autre", label: "Autre" },
] as const;

export const HEALTH_OPTIONS = [
  { value: "undetectable", label: "Indétectable" },
  { value: "prep", label: "PrEP" },
  { value: "capote", label: "Capote" },
  { value: "bbk", label: "BBK" },
  { value: "doxy", label: "DoxyPEP" },
  { value: "sans", label: "Sans protection" },
] as const;

export const GENDER_OPTIONS = [
  { value: "homme", label: "Homme" },
  { value: "homme-trans", label: "Homme trans" },
  { value: "femme", label: "Femme" },
  { value: "femme-trans", label: "Femme trans" },
  { value: "non-binaire", label: "Non binaire" },
  { value: "prive", label: "Je préfère ne pas dire" },
] as const;

export const MORE_GENDER_OPTIONS = [
  "Trans masculin",
  "Trans féminin",
  "Travesti",
  "Androgyne",
  "Butch",
  "Fem",
  "Queer",
  "Genderfluid",
  "Agender",
  "Two-spirit",
] as const;

export const TRIBES = [
  "Coupe",
  "Sauna",
  "Discret",
  "L'autre",
  "Ours",
  "Loup",
  "Otarie",
  "Twink",
  "Daddy",
  "Sportif",
  "Musclé",
  "Poilu",
  "Épilation",
  "Cuir",
  "Leather",
  "Pup",
  "Fétichiste",
  "Naturiste",
  "Randonneur",
  "Geek",
  "Metal",
  "Hipster",
  "Bear",
  "Chubby",
  "Chaser",
  "Queer",
  "Androgyne",
  "Efféminé",
  "Masculin",
  "Jeune",
  "Mature",
  "Barbu",
  "Tatoué",
  "Percé",
] as const;

export const LOOKING_FOR_OPTIONS = [
  "Discuter",
  "Rendez-vous",
  "Amitié",
  "Réseaux",
  "Relation",
  "Plaisir",
  "On ne sait jamais",
] as const;

export const MEETING_PLACES = [
  "Chez moi",
  "Chez toi",
  "Bar",
  "Café",
  "Restaurant",
  "Sauna",
  "Plein air",
] as const;

export const POSITION_OPTIONS = [
  "Actif",
  "Passif",
  "Versa",
  "Versa actif",
  "Versa passif",
  "Sans pénétration",
  "Soft",
] as const;

export const MORPHOLOGY_OPTIONS = [
  "Mince",
  "Svelte",
  "Moyen",
  "Sportif",
  "Musclé",
  "Enrobé",
  "Fort",
  "Grand",
  "Petit",
] as const;

export const ETHNICITY_OPTIONS = [
  "Blanc",
  "Méditerranéen",
  "Latino",
  "Noir",
  "Arabe",
  "Asiatique",
  "Indien",
  "Métis",
  "Autre",
  "Je préfère ne pas dire",
] as const;

export const RELATIONSHIP_OPTIONS = [
  "Célibataire",
  "En couple",
  "En couple ouvert",
  "Marié",
  "En instance de divorce",
  "C'est compliqué",
  "Je préfère ne pas dire",
] as const;

export const HIV_STATUS_OPTIONS = [
  "Ne pas afficher",
  "Négatif",
  "Positif",
  "Positif indétectable",
  "Je préfère en parler",
] as const;

export const PROTECTION_OPTIONS = [
  "Préservatif",
  "DoxyPEP",
  "PrEP",
  "No capote",
  "Je ne consomme pas de drogue",
  "Je préfère en parler",
] as const;

export const CHAT_ORDER_OPTIONS = [
  "Visage d'abord",
  "Corps d'abord",
  "Album d'abord",
] as const;

export const NSFW_OPTIONS = [
  "Ne jamais afficher",
  "Me demander à chaque fois",
  "Toujours afficher",
] as const;

export const SUBSCRIPTION_PLANS = [
  {
    id: "free",
    name: "Gratuit",
    price: "Gratuit",
    features: [
      "50 profils maximum, actifs puis connexions récentes",
      "Sans sélection En ligne, Connexion récente ou Âge",
      "Cartes publicitaires identifiées dans la découverte",
      "Photos éphémères : 2 par jour (disparaissent 10 s après envoi)",
      "Photos de profil permanents",
    ],
  },
  {
    id: "plus",
    name: "Essentiel",
    price: "4,99 € / mois",
    features: [
      "Jusqu’à 200 profils à proximité",
      "Sans publicité",
      "Filtres En ligne, Connexion récente et Âge",
      "1 message dans chaque discussion avec match",
      "Photos éphémères : 5 par jour (disparaissent 10 s après envoi)",
      "Accusés de lecture des messages",
      "Phrases personnelles à enregistrer",
      "Messages vocaux",
      "Albums privés et profils complets",
      "Phrases prédéfinies dans le chat",
      "Mode incognito",
      "Qui a vu mon profil en détail",
    ],
  },
  {
    id: "gold",
    name: "Libre",
    price: "9,99 € / mois",
    features: [
      "Tout Essentiel",
      "Photos éphémères illimitées (disparaissent 10 s après envoi)",
      "Photos de profil permanents",
      "Annulation d’un envoi sous 24 h",
      "Indicateur de frappe et traduction du chat",
      "Voir si le destinataire est en train d’écrire",
    ],
  },
] as const;

export type SubscriptionTier = (typeof SUBSCRIPTION_PLANS)[number]["id"];

export function canViewReadReceipts(tier: string | null | undefined, role?: string | null): boolean {
  return role === "admin" || tier === "plus" || tier === "gold";
}

export type TravelPlan = {
  city: string;
  postal: string;
  start: string;
  end: string;
};

export type ProfileVisibility = {
  body: boolean;
  tribes: boolean;
  health: boolean;
  travel: boolean;
  socials: boolean;
};

export type ProfileDetails = {
  gender: string;
  genderMore: string[];
  tribes: string[];
  interestedTribes: string[];
  lookingFor: string[];
  meetingPlaces: string[];
  height: string;
  weight: string;
  morphology: string;
  position: string;
  ethnicity: string;
  relationship: string;
  showBody: boolean;
  travel: TravelPlan[];
  hivStatus: string;
  lastTest: string;
  protection: string[];
  chatOrder: string;
  nsfw: string;
  spotify: string;
  appleMusic: string;
  soundcloud: string;
  visibility: ProfileVisibility;
  hideOnline: boolean;
  incognito: boolean;
};

export const DEFAULT_PROFILE_DETAILS: ProfileDetails = {
  gender: "",
  genderMore: [],
  tribes: [],
  interestedTribes: [],
  lookingFor: [],
  meetingPlaces: [],
  height: "",
  weight: "",
  morphology: "",
  position: "",
  ethnicity: "",
  relationship: "",
  showBody: false,
  travel: [],
  hivStatus: "",
  lastTest: "",
  protection: [],
  chatOrder: "",
  nsfw: "Ne jamais afficher",
  spotify: "",
  appleMusic: "",
  soundcloud: "",
  visibility: {
    body: true,
    tribes: true,
    health: false,
    travel: true,
    socials: true,
  },
  hideOnline: false,
  incognito: false,
};

const stringList = (value: unknown, max = 12): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").slice(0, max)
    : [];

const text = (value: unknown, max = 80): string =>
  typeof value === "string" ? value.slice(0, max) : "";

export function parseProfileDetails(raw: unknown): ProfileDetails {
  let source: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        source = parsed as Record<string, unknown>;
    } catch {
      source = {};
    }
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    source = raw as Record<string, unknown>;
  }
  const visibility =
    source.visibility && typeof source.visibility === "object"
      ? (source.visibility as Record<string, unknown>)
      : {};
  const travel = Array.isArray(source.travel)
    ? source.travel
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .slice(0, 3)
        .map((item) => ({
          city: text(item.city, 60),
          postal: text(item.postal, 10),
          start: text(item.start, 10),
          end: text(item.end, 10),
        }))
    : [];
  return {
    gender: text(source.gender, 40),
    genderMore: stringList(source.genderMore, 3),
    tribes: stringList(source.tribes, 8),
    interestedTribes: stringList(source.interestedTribes, 8),
    lookingFor: stringList(source.lookingFor, 7),
    meetingPlaces: stringList(source.meetingPlaces, 7),
    height: text(source.height, 3),
    weight: text(source.weight, 3),
    morphology: text(source.morphology, 40),
    position: text(source.position, 40),
    ethnicity: text(source.ethnicity, 40),
    relationship: text(source.relationship, 40),
    showBody: source.showBody === true,
    travel,
    hivStatus: text(source.hivStatus, 40),
    lastTest: text(source.lastTest, 10),
    protection: stringList(source.protection, 6),
    chatOrder: text(source.chatOrder, 40),
    nsfw: text(source.nsfw, 40) || DEFAULT_PROFILE_DETAILS.nsfw,
    spotify: text(source.spotify, 80),
    appleMusic: text(source.appleMusic, 80),
    soundcloud: text(source.soundcloud, 80),
    visibility: {
      body: visibility.body !== false,
      tribes: visibility.tribes !== false,
      health: visibility.health === true,
      travel: visibility.travel !== false,
      socials: visibility.socials !== false,
    },
    hideOnline: source.hideOnline === true,
    incognito: source.incognito === true,
  };
}
