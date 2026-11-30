import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { getChatGPTUser } from "../../chatgpt-auth";
import { memberAccess } from "../exemples/access";
import { designerPreviewUnlocked, isSiteDesigner } from "../owner";
import { MemberMap, type MapData } from "./member-map";
import "leaflet/dist/leaflet.css";
import "./carte.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Carte · PulseGay",
  robots: { index: false, follow: false },
};

/** Pins fictifs Lyon — Image 84 (La Plaine / Mermoz / Lacassagne). */
const previewData: MapData = {
  own: {
    mode: "approximate",
    latitude: 45.734,
    longitude: 4.875,
    updatedAt: "2026-11-30T04:00:00.000Z",
  },
  members: [
    { id: "ex-milo", pseudo: "Milo", latitude: 45.748, longitude: 4.86, portrait: 0, city: "Lyon 8e", online: true },
    { id: "ex-ilyes", pseudo: "Ilyès", latitude: 45.756, longitude: 4.852, portrait: 5, city: "Lyon 3e", online: true },
    { id: "ex-elias", pseudo: "Élias", latitude: 45.74, longitude: 4.868, portrait: 2, city: "Villeurbanne", online: false },
    { id: "ex-sacha", pseudo: "Sacha", latitude: 45.752, longitude: 4.842, portrait: 1, city: "Lyon 1er", online: true },
    { id: "ex-max", pseudo: "Max", latitude: 45.728, longitude: 4.88, portrait: 3, city: "Lyon 8e", online: true },
    { id: "ex-leo", pseudo: "Léo", latitude: 45.738, longitude: 4.858, portrait: 4, city: "Lyon 7e", online: false },
    { id: "ex-yanis", pseudo: "Yanis", latitude: 45.762, longitude: 4.888, portrait: 2, city: "Villeurbanne", online: true },
    { id: "ex-kira", pseudo: "Kira", latitude: 45.72, longitude: 4.91, portrait: 3, city: "Saint Priest", online: true },
    { id: "ex-rayan", pseudo: "Rayan", latitude: 45.705, longitude: 4.885, portrait: 0, city: "Vénissieux", online: false },
    { id: "ex-luna", pseudo: "Luna", latitude: 45.745, longitude: 4.872, portrait: 2, city: "Lyon 8e", online: true },
  ].map(({ portrait, ...profile }) => ({
    ...profile,
    photo: "/espace/exemples/portraits",
    photoOffset: `${(portrait % 2) * 100}% ${Math.floor(portrait / 2) * 50}%`,
    mode: "approximate" as const,
    updatedAt: "2026-11-30T04:00:00.000Z",
  })),
};

export default async function Carte({
  searchParams,
}: {
  searchParams: Promise<{ depuis?: string | string[] }>;
}) {
  const fromProfile = (await searchParams).depuis === "profil";
  const returnPath = fromProfile
    ? "/espace/carte?depuis=profil"
    : "/espace/carte";
  const user = await getChatGPTUser();
  const unlocked = designerPreviewUnlocked(env);
  const preview =
    unlocked ||
    (user ? isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL) : false);

  if (!user && !preview) {
    redirect(`/connexion?return_to=${encodeURIComponent(returnPath)}`);
  }

  if (preview) {
    return <MemberMap previewData={previewData} fromProfile={fromProfile} />;
  }

  const access = await memberAccess(user!);
  if (access === 403) redirect("/espace?onglet=decouvrir");
  if (access === 503) throw new Error("La carte est momentanément indisponible.");
  return <MemberMap fromProfile={fromProfile} />;
}
