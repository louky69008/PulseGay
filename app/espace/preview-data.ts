import type { Data } from "../pulse";

const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
const weekend = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
const portrait = (index: number) => ({
  photo: "/espace/exemples/portraits",
  photoOffset: `${(index % 2) * 100}% ${Math.floor(index / 2) * 50}%`,
});

export const previewData: Data = {
  account: {
    id: "loic-designer",
    pseudo: "Loïc",
    bio: "Concepteur / admin PulseGay — prévisualisation locale.",
    city: "Paris",
    age: 35,
    photo: null,
  },
  members: [
    { id: "milo", pseudo: "Milo", age: 28, city: "Lyon", bio: "Concerts et balades.", online: true, recentlyActive: true, liked: true, instagramHandle: "milo_exemple", ...portrait(0) },
    { id: "sacha", pseudo: "Sacha", age: 31, city: "Lyon", bio: "Expo, jeux et sorties.", online: true, recentlyActive: true, ...portrait(1) },
    { id: "elias", pseudo: "Élias", age: 27, city: "Marseille", bio: "Photographie et voyage.", online: false, recentlyActive: true, ...portrait(2) },
    { id: "ilyes", pseudo: "Ilyès", age: 30, city: "Paris", bio: "Jazz, cuisine et rencontres de groupe.", online: true, recentlyActive: true, ...portrait(5) },
    { id: "noe", pseudo: "Noé", age: 29, city: "Bordeaux", bio: "Toujours partant pour un brunch.", online: false, ...portrait(4) },
    { id: "karim", pseudo: "Karim", age: 32, city: "Lille", bio: "Sport et cinéma.", online: true, recentlyActive: true, ...portrait(3) },
  ],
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
  ],
  chills: [
    {
      id: "chill-demo-1",
      title: "Soirée jeux et musique",
      description: "Une soirée détendue en petit groupe.",
      category: "soiree",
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
      city: "Lyon",
      district: "Confluence",
      starts_at: weekend,
      capacity: 6,
      taken: 2,
      owner_id: "loic-designer",
      organizer: "Loïc",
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
