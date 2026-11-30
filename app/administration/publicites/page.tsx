import { env } from "cloudflare:workers";
import { notFound } from "next/navigation";
import { getChatGPTUser } from "../../chatgpt-auth";
import { canAccessAdsAdmin } from "../../../lib/ops-access";
import { CampaignManager } from "./campaign-manager";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Publicités · Centre ops PulseGay",
  robots: { index: false, follow: false },
};

export default async function Publicites() {
  const user = await getChatGPTUser();
  if (!canAccessAdsAdmin(user) || !env.DB) notFound();
  return (
    <>
      <h1>Campagnes publicitaires</h1>
      <p className="ops-lead">
        Emplacements intégrés à la grille de profils (comme une carte membre,
        clairement marquée « Publicité »). Visibles uniquement sur la formule Gratuit —
        jamais sur Essentiel ou Libre. Vente directe, sans régie externe.
      </p>
      <CampaignManager />
    </>
  );
}
