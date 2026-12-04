import { RedirectTo, signInPath, usePageMeta, useSearchParams } from "@/lib/navigation";
import { usePageContext } from "@/lib/page-context";
import { MemberMap, type MapData } from "./member-map";
import "leaflet/dist/leaflet.css";
import "./carte.css";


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
    photo: "/api/example-portraits",
    photoOffset: `${(portrait % 2) * 100}% ${Math.floor(portrait / 2) * 50}%`,
    mode: "approximate" as const,
    updatedAt: "2026-11-01T12:00:00.000Z",
  })),
};

export default function Carte() {
  usePageMeta("À proximité · PulseGay", true);
  const fromProfile = useSearchParams().get("depuis") === "profil";
  const context = usePageContext();
  if (context.isPending) return null;
  if (context.isError) throw new Error("La carte est momentanément indisponible.");
  const { user, designer } = context.data;
  if (!user) return <RedirectTo href={signInPath(fromProfile ? "/espace/carte?depuis=profil" : "/espace/carte")} />;
  if (designer)
    return <MemberMap previewData={previewData} fromProfile={fromProfile} />;
  const access = context.data.memberAccess;
  if (access === 403) return <RedirectTo href="/espace?onglet=decouvrir" />;
  if (access === 503 || access === 401) throw new Error("La carte est momentanément indisponible.");
  return <MemberMap fromProfile={fromProfile} />;
}
