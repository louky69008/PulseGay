import type { Data, Member } from "../pulse-types";
import type { ProfileRoom } from "../../lib/rooms";

const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
const weekend = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
const tonight = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
const friday = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

const portrait = (index: number) => ({
  photo: "/espace/exemples/portraits",
  photoOffset: `${(index % 2) * 100}% ${Math.floor(index / 2) * 50}%`,
});

export type PreviewMember = Member & {
  /** Salons où le profil fictif apparaît. */
  salons: ProfileRoom[];
  distance?: number | null;
};

const previewMembers: PreviewMember[] = [
  // —— Pulse Gay / Bi / Hétéro (général) ——
  { id: "milo", pseudo: "Milo", age: 28, city: "Lyon", district: "Lyon 8e", bio: "Concerts et balades.", online: true, liked: true, distance: 850, instagramHandle: "milo_exemple", salons: ["general"], ...portrait(0) },
  { id: "sacha", pseudo: "Sacha", age: 31, city: "Lyon", district: "Lyon 3e", bio: "Expo, jeux et sorties.", online: true, distance: 1200, salons: ["general"], ...portrait(1) },
  { id: "elias", pseudo: "Élias", age: 27, city: "Villeurbanne", district: "Villeurbanne", bio: "Photographie et voyage.", online: false, recentlyActive: true, lastSeenAt: new Date(Date.now() - 25 * 60_000).toISOString(), distance: 3400, salons: ["general"], ...portrait(2) },
  { id: "ilyes", pseudo: "Ilyès", age: 30, city: "Lyon", district: "Lyon 1er", bio: "Jazz, cuisine et groupes.", online: true, distance: 2100, salons: ["general"], ...portrait(5) },
  { id: "noe", pseudo: "Noé", age: 29, city: "Caluire", district: "Caluire", bio: "Brunch et terrasses.", online: false, distance: 5600, salons: ["general"], ...portrait(4) },
  { id: "karim", pseudo: "Karim", age: 32, city: "Lyon", district: "Lyon 8e", bio: "Sport et cinéma.", online: true, distance: 980, salons: ["general"], ...portrait(3) },
  { id: "theo", pseudo: "Théo", age: 26, city: "Lyon", district: "Lyon 7e", bio: "Tech et afterworks.", online: true, distance: 1500, salons: ["general"], ...portrait(0) },
  { id: "adam", pseudo: "Adam", age: 34, city: "Oullins", district: "Oullins", bio: "Rando et séries.", online: false, distance: 7800, salons: ["general"], ...portrait(1) },

  // —— Les suceurs / Pompeurs ——
  { id: "max-p", pseudo: "Max", age: 29, city: "Lyon", district: "Lyon 8e", bio: "Discret, direct, respectueux.", online: true, distance: 600, salons: ["pompeurs"], ...portrait(3) },
  { id: "leo-p", pseudo: "Léo", age: 33, city: "Lyon", district: "Lyon 3e", bio: "Soirées sans prise de tête.", online: true, distance: 1900, salons: ["pompeurs"], ...portrait(5) },
  { id: "yanis-p", pseudo: "Yanis", age: 27, city: "Villeurbanne", district: "Villeurbanne", bio: "Curieux et cool.", online: false, recentlyActive: true, lastSeenAt: new Date(Date.now() - 90 * 60_000).toISOString(), distance: 4200, salons: ["pompeurs"], ...portrait(2) },
  { id: "hugo-p", pseudo: "Hugo", age: 31, city: "Lyon", district: "Lyon 1er", bio: "Plan simple, bon feeling.", online: true, distance: 1100, salons: ["pompeurs"], ...portrait(4) },
  { id: "nico-p", pseudo: "Nico", age: 35, city: "Bron", district: "Bron", bio: "Dispo en semaine.", online: false, distance: 6500, salons: ["pompeurs"], ...portrait(1) },
  { id: "rayan-p", pseudo: "Rayan", age: 28, city: "Vénissieux", district: "Vénissieux", bio: "Ambiance cash et bienveillante.", online: true, distance: 2300, salons: ["pompeurs"], ...portrait(0) },

  // —— Trans / Trav ——
  { id: "luna-t", pseudo: "Luna", age: 26, city: "Lyon", district: "Lyon 8e", bio: "Soirées, mode et conversations.", online: true, distance: 700, salons: ["trans-trav"], ...portrait(2) },
  { id: "maya-t", pseudo: "Maya", age: 30, city: "Lyon", district: "Lyon 3e", bio: "Soft ou intense, selon le feeling.", online: true, distance: 1600, salons: ["trans-trav"], ...portrait(4) },
  { id: "zoe-t", pseudo: "Zoé", age: 28, city: "Villeurbanne", district: "Villeurbanne", bio: "Respect first.", online: false, recentlyActive: true, lastSeenAt: new Date(Date.now() - 3 * 60_000).toISOString(), distance: 3900, salons: ["trans-trav"], ...portrait(5) },
  { id: "kira-t", pseudo: "Kira", age: 32, city: "Saint-Priest", district: "Saint Priest", bio: "Après le boulot, un verre ?", online: true, distance: 1400, salons: ["trans-trav"], ...portrait(3) },
  { id: "nina-t", pseudo: "Nina", age: 27, city: "Caluire", district: "Caluire", bio: "Fun, douce et claire.", online: true, distance: 5100, salons: ["trans-trav"], ...portrait(1) },
  { id: "alex-t", pseudo: "Alex", age: 29, city: "Lyon", district: "Lyon 1er", bio: "Rencontres chill.", online: false, distance: 2200, salons: ["trans-trav"], ...portrait(0) },
];

export function previewMembersForRoom(room: ProfileRoom): Member[] {
  return previewMembers
    .filter((member) => member.salons.includes(room))
    .map(({ salons: _salons, ...member }) => member);
}

export const previewData: Data = {
  account: {
    id: "preview-owner",
    pseudo: "Profil de démonstration",
    bio: "Un profil fictif pour explorer PulseGay.",
    city: "Lyon",
    age: 29,
    photo: null,
    rooms: ["pompeurs"],
  },
  members: previewMembersForRoom("general"),
  likedMembers: previewMembers.filter((m) => m.liked).map(({ salons: _s, ...m }) => m),
  matches: [
    {
      id: "milo",
      pseudo: "Milo",
      ...portrait(0),
      city: "Lyon",
      age: 28,
      online: true,
      last_message: "On se retrouve samedi ?",
      last_message_at: new Date().toISOString(),
    },
    {
      id: "luna-t",
      pseudo: "Luna",
      ...portrait(2),
      city: "Lyon",
      age: 26,
      online: true,
      last_message: "Tu es libre ce soir ?",
      last_message_at: new Date(Date.now() - 3600_000).toISOString(),
    },
  ],
  chills: [
    {
      id: "chill-demo-1",
      title: "Soirée jeux et musique",
      description: "Une soirée détendue en petit groupe.",
      category: "soiree",
      listing_kind: "host",
      city: "Lyon",
      district: "Presqu’île",
      starts_at: tomorrow,
      capacity: 8,
      taken: 3,
      owner_id: "sacha",
      organizer: "Sacha",
    },
    {
      id: "chill-demo-2",
      title: "Balade et café",
      description: "Une promenade suivie d’un café ensemble.",
      category: "sortie",
      listing_kind: "host",
      city: "Lyon",
      district: "Confluence",
      starts_at: weekend,
      capacity: 6,
      taken: 2,
      owner_id: "preview-owner",
      organizer: "Profil de démonstration",
    },
    {
      id: "chill-demo-3",
      title: "After d’appart — ambiance lounge",
      description: "Petit comité, playlists et discussions jusqu’au bout de la nuit.",
      category: "soiree",
      listing_kind: "host",
      city: "Lyon",
      district: "Guillotière",
      starts_at: tonight,
      capacity: 10,
      taken: 4,
      owner_id: "ilyes",
      organizer: "Ilyès",
    },
    {
      id: "chill-demo-4",
      title: "Je cherche une soirée ce week-end",
      description: "Dispo vendredi ou samedi, bonne énergie obligatoire.",
      category: "soiree",
      listing_kind: "looking",
      city: "Lyon",
      district: null,
      starts_at: friday,
      capacity: 150,
      taken: 0,
      owner_id: "karim",
      organizer: "Karim",
    },
    {
      id: "chill-demo-5",
      title: "Apéro rooftop puis after",
      description: "On commence dehors, on finit en appart.",
      category: "soiree",
      listing_kind: "host",
      city: "Villeurbanne",
      district: "Gratte-ciel",
      starts_at: weekend,
      capacity: 12,
      taken: 5,
      owner_id: "theo",
      organizer: "Théo",
    },
  ],
  applications: [
    {
      id: "application-demo",
      chill_id: "chill-demo-2",
      title: "Balade et café",
      applicant_id: "milo",
      pseudo: "Milo",
      note: "Partant pour la balade !",
      status: "pending",
    },
  ],
  notifications: [
    {
      id: "notice-demo",
      chill_id: "chill-demo-1",
      title: "Soirée jeux et musique",
      status: "accepted",
      decided_at: new Date().toISOString(),
    },
  ],
};
