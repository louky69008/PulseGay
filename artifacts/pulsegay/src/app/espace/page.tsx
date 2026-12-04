import Pulse from "../pulse";
import { previewData } from "./preview-data";
import { isProfileRoom } from "../../lib/rooms";
import { RedirectTo, signInPath, usePageMeta, useSearchParams } from "@/lib/navigation";
import { usePageContext } from "@/lib/page-context";

export default function Espace() {
  usePageMeta("Espace membre · PulseGay", true);
  const params = useSearchParams();
  const context = usePageContext();
  const onglet = params.get("onglet") ?? undefined;
  const salon = params.get("salon") ?? undefined;
  const initialRoom = isProfileRoom(salon) ? salon : "general";
  const initialTab = onglet === "after" ? "discover" : onglet === "decouvrir" || onglet === "profils" || isProfileRoom(salon) ? "members" : onglet === "profil" ? "profile" : undefined;
  const destination = new URLSearchParams();
  if (typeof onglet === "string") destination.set("onglet", onglet);
  if (isProfileRoom(salon)) destination.set("salon", salon);
  if (context.isPending) return null;
  if (context.isError) throw new Error("L’espace membre est momentanément indisponible.");
  const user = context.data?.user ?? null;
  if (!user) return <RedirectTo href={signInPath(`/espace${destination.size ? `?${destination}` : ""}`)} />;
  const preview = context.data?.designer ?? false;
  return (
    <>
      {context.data?.moderator && (
        <div className="moderation-shortcut">
          <a href="/administration">Modération</a>
        </div>
      )}
      {user.role === "admin" && <div className="moderation-shortcut"><a href="/administration/publicites">Gérer les publicités</a></div>}
      <Pulse
        initialTab={initialTab}
        initialRoom={initialRoom}
        previewFixture={preview ? previewData : undefined}
        accountEmail={preview ? "demo@example.test" : user.email}
      />
    </>
  );
}
