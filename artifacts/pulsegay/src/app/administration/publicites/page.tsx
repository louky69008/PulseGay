import Link, { usePageMeta } from "@/lib/navigation";
import { usePageContext } from "@/lib/page-context";
import NotFound from "@/pages/not-found";
import { CampaignManager } from "./campaign-manager";

export default function Publicites() {
  usePageMeta("Publicités · Administration PulseGay", true);
  const context = usePageContext();
  if (context.isPending) return null;
  const user = context.data?.user;
  if (!user || user.role !== "admin") return <NotFound />;
  return <main className="privacy-sheet"><Link href="/espace">← Espace membre</Link><h1>Campagnes publicitaires</h1>
    <p>Vente directe d’emplacements, sans régie externe ni suivi des membres. Les publicités sont affichées uniquement sur la formule Gratuit, jamais sur Essentiel ou Libre.</p>
    <CampaignManager />
  </main>;
}
