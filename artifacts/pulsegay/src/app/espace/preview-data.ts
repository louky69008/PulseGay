import type { Data } from "../pulse";

const tomorrow = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
const weekend = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const portrait = (index: number) => ({
  photo: "/api/example-portraits",
  photoOffset: `${(index % 2) * 100}% ${Math.floor(index / 2) * 50}%`,
});

const demoMembers: Data["members"] = [
    { id: "milo", distance: 2, now: true, pseudo: "Milo", age: 28, city: "Lyon", bio: "Concerts et balades.", online: true, recentlyActive: true, liked: true, instagramHandle: "milo_exemple", ...portrait(0),
      photos: [
        { id: "milo-portrait", url: portrait(0).photo, content_type: "image/webp", is_video: false },
        { id: "milo-video", url: "/media/video-de-demonstration.mp4", content_type: "video/mp4", is_video: true },
      ] },
    { id: "sacha", distance: 4, pseudo: "Sacha", age: 31, city: "Lyon", bio: "Expo, jeux et sorties.", online: true, recentlyActive: true, ...portrait(1) },
    { id: "elias", pseudo: "Élias", age: 27, city: "Marseille", bio: "Photographie et voyage.", online: false, recentlyActive: true, ...portrait(2) },
    { id: "ilyes", pseudo: "Ilyès", age: 30, city: "Paris", bio: "Jazz, cuisine et rencontres de groupe.", online: true, recentlyActive: true, ...portrait(5) },
    { id: "noe", pseudo: "Noé", age: 29, city: "Bordeaux", bio: "Toujours partant pour un brunch.", online: false, presenceVisible: true, ...portrait(4) },
    { id: "karim", pseudo: "Karim", age: 32, city: "Lille", bio: "Sport et cinéma.", online: true, recentlyActive: true, ...portrait(3) },
    { id: "yanis", distance: 7, pseudo: "Yanis", age: 26, city: "Lyon", bio: "Je repère les terrasses au soleil et les petits concerts sans réservation.", online: true, recentlyActive: true, presenceVisible: true, joined_at: daysAgo(2), photo: "/api/example-portraits?id=yanis" },
    { id: "minh", pseudo: "Minh", age: 37, city: "Nantes", bio: "Cuisine maison, disques vinyles et discussions qui s’éternisent.", online: false, recentlyActive: false, presenceVisible: true, joined_at: daysAgo(29), photo: "/api/example-portraits?id=minh" },
    { id: "bastien", distance: 9, pseudo: "Bastien", age: 30, city: "Villeurbanne", bio: "Balades à vélo, marchés et bons cafés le dimanche.", online: false, recentlyActive: false, presenceVisible: true, joined_at: daysAgo(41), photo: "/api/example-portraits?id=bastien" },
    { id: "malik", pseudo: "Malik", age: 34, city: "Lyon", bio: "J’organise des soirées vinyles. Un faible pour la soul et le funk.", online: true, recentlyActive: true, presenceVisible: true, joined_at: daysAgo(16), photo: "/api/example-portraits?id=malik" },
    { id: "sam", pseudo: "Sam", age: 24, city: "Montpellier", bio: "Je découvre la ville à pied, appareil photo en main.", online: true, recentlyActive: true, presenceVisible: true, joined_at: daysAgo(4), photo: "/api/example-portraits?id=sam" },
    { id: "leon", pseudo: "Léon", age: 41, city: "Grenoble", bio: "Les randonnées tôt, les dîners entre amis tard.", online: false, recentlyActive: false, presenceVisible: true, joined_at: daysAgo(61), photo: "/api/example-portraits?id=leon" },
];
const demoMatches = new Set(["milo", "sacha", "elias", "ilyes", "karim", "yanis"]);

export const previewData: Data = {
  account: {
    id: "preview-owner",
    pseudo: "Profil de démonstration",
    bio: "Un profil fictif pour explorer PulseGay.",
    city: "Lyon",
    age: 29,
    photo: null,
  },
  members: demoMembers.map((member) => ({ ...member, liked: demoMatches.has(member.id) })),
  matches: demoMembers.filter((member) => demoMatches.has(member.id)).map((member) => ({
    id: member.id, pseudo: member.pseudo, photo: member.photo ?? null, photoOffset: member.photoOffset,
    city: member.city, age: member.age, online: member.online ?? false,
    last_message: member.id === "milo" ? "On se retrouve samedi ?" : null,
    last_message_at: member.id === "milo" ? new Date().toISOString() : null,
  })),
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
      owner_id: "preview-owner",
      organizer: "Profil de démonstration",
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
