import { env } from "cloudflare:workers";
import { requireChatGPTUser } from "../chatgpt-auth";
import Pulse from "../pulse";
import { isModerator } from "../../lib/moderation";
import { isSiteDesigner } from "./owner";
import { previewData } from "./preview-data";
import { isProfileRoom } from "../../lib/rooms";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Espace membre · PulseGay",
  robots: { index: false, follow: false },
};

export default async function Espace({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string | string[]; salon?: string | string[] }>;
}) {
  const { onglet, salon } = await searchParams;
  const initialRoom = isProfileRoom(salon) ? salon : "general";
  const initialTab = onglet === "after" ? "discover" : onglet === "decouvrir" || onglet === "profils" || isProfileRoom(salon) ? "members" : onglet === "profil" ? "profile" : undefined;
  const destination = new URLSearchParams();
  if (typeof onglet === "string") destination.set("onglet", onglet);
  if (isProfileRoom(salon)) destination.set("salon", salon);
  const user = await requireChatGPTUser(`/espace${destination.size ? `?${destination}` : ""}`);
  const preview =
    env.PULSEGAY_DESIGNER_PREVIEW === "true" ||
    env.PULSEGAY_DESIGNER_PREVIEW === "1" ||
    isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL);
  return (
    <>
      {isModerator(user.email, env.PULSEGAY_MODERATOR_EMAIL) && (
        <div className="moderation-shortcut">
          <a href="/administration">Modération</a>
        </div>
      )}
      {user.role === "admin" && <div className="moderation-shortcut"><a href="/administration/publicites">Gérer les publicités</a></div>}
      <Pulse
        initialTab={initialTab}
        initialRoom={initialRoom}
        previewFixture={preview ? previewData : undefined}
        accountEmail={user.email}
      />
    </>
  );
}
