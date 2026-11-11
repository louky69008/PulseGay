import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../../chatgpt-auth";
import { memberAccess } from "../exemples/access";
import { isSiteDesigner } from "../owner";
import { MemberMap, type MapData } from "./member-map";
import "leaflet/dist/leaflet.css";
import "./carte.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "À proximité · PulseGay",
  robots: { index: false, follow: false },
};

const previewData: MapData = {
  own: null,
  members: [
    { id: "ex-milo", pseudo: "Milo", latitude: 45.78, longitude: 4.86, portrait: 0 },
    { id: "ex-ilyes", pseudo: "Ilyès", latitude: 45.76, longitude: 4.82, portrait: 5 },
    { id: "ex-elias", pseudo: "Élias", latitude: 45.74, longitude: 4.84, portrait: 2 },
    { id: "ex-sacha", pseudo: "Sacha", latitude: 45.78, longitude: 4.82, portrait: 1 },
  ].map(({ portrait, ...profile }) => ({
    ...profile,
    city: "Lyon",
    photo: "/espace/exemples/portraits",
    photoOffset: `${(portrait % 2) * 100}% ${Math.floor(portrait / 2) * 50}%`,
    mode: "approximate",
    updatedAt: "2026-11-01T12:00:00.000Z",
  })),
};

export default async function Carte({
  searchParams,
}: {
  searchParams: Promise<{ depuis?: string | string[] }>;
}) {
  const fromProfile = (await searchParams).depuis === "profil";
  const user = await requireChatGPTUser(fromProfile ? "/espace/carte?depuis=profil" : "/espace/carte");
  if (isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL))
    return <MemberMap previewData={previewData} fromProfile={fromProfile} />;
  const access = await memberAccess(user);
  if (access === 403) redirect("/espace?onglet=decouvrir");
  if (access === 503) throw new Error("La carte est momentanément indisponible.");
  return <MemberMap fromProfile={fromProfile} />;
}
