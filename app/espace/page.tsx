import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { getChatGPTUser } from "../chatgpt-auth";
import Pulse from "../pulse";
import { canAccessOps, canAccessAdsAdmin } from "../../lib/ops-access";
import { DesignerPersist } from "../components/designer-persist";
import { designerPreviewUnlocked, isSiteDesigner } from "./owner";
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
  const { onglet: ongletRaw, salon: salonRaw } = await searchParams;
  const onglet = Array.isArray(ongletRaw) ? ongletRaw[0] : ongletRaw;
  const salon = Array.isArray(salonRaw) ? salonRaw[0] : salonRaw;
  const initialRoom = isProfileRoom(salon) ? salon : "general";
  const initialTab =
    onglet === "after"
      ? "discover"
      : onglet === "decouvrir" || onglet === "profils" || isProfileRoom(salon)
        ? "members"
        : onglet === "profil"
          ? "profile"
          : "members";
  const destination = new URLSearchParams();
  if (onglet) destination.set("onglet", onglet);
  if (isProfileRoom(salon)) destination.set("salon", salon);
  const returnPath = `/espace${destination.size ? `?${destination}` : ""}`;

  const user = await getChatGPTUser();
  const unlocked = designerPreviewUnlocked(env);
  const preview =
    unlocked ||
    (user ? isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL) : false);

  if (!user && !preview) {
    redirect(`/connexion?return_to=${encodeURIComponent(returnPath)}`);
  }

  const ops = user ? canAccessOps(user, env.PULSEGAY_MODERATOR_EMAIL) : false;
  const ads = user ? canAccessAdsAdmin(user) : false;
  return (
    <>
      <DesignerPersist active={preview} />
      <div className="moderation-shortcut" style={{ display: "flex", gap: 12, justifyContent: "flex-end", flexWrap: "wrap" }}>
        {preview ? (
          <span style={{ opacity: 0.75 }}>Mode aperçu concepteur · données fictives</span>
        ) : null}
        <a href="/aide">Aide & support</a>
        {ops && <a href="/administration">Centre ops</a>}
        {ads && <a href="/administration/publicites">Publicités</a>}
      </div>
      <Pulse
        initialTab={initialTab}
        initialRoom={initialRoom}
        previewFixture={preview ? previewData : undefined}
        accountEmail={preview ? "concepteur@pulsegay.local" : user!.email}
      />
    </>
  );
}
