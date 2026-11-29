import { env } from "cloudflare:workers";
import { requireChatGPTUser } from "../chatgpt-auth";
import Pulse from "../pulse";
import { isModerator } from "../../lib/moderation";
import { isSiteDesigner } from "./owner";
import { previewData } from "./preview-data";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Espace membre · PulseGay",
  robots: { index: false, follow: false },
};

export default async function Espace({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string | string[] }>;
}) {
  const { onglet } = await searchParams;
  const initialTab = onglet === "decouvrir" || onglet === "profils" ? "members" : onglet === "profil" ? "profile" : undefined;
  const user = await requireChatGPTUser(initialTab ? `/espace?onglet=${onglet}` : "/espace");
  const preview = isSiteDesigner(user.email, env.PULSEGAY_OWNER_EMAIL);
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
        previewFixture={preview ? previewData : undefined}
        accountEmail={preview ? "demo@example.test" : user.email}
      />
    </>
  );
}
