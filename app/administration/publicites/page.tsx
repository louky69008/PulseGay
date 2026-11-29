import { env } from "cloudflare:workers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChatGPTUser } from "../../chatgpt-auth";
import { CampaignManager } from "./campaign-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Publicités · Administration PulseGay", robots: { index: false, follow: false } };

export default async function Publicites() {
  const user = await getChatGPTUser();
  if (!user || !env.DB) notFound();
  const member = await env.DB.prepare("SELECT role FROM members WHERE id=?").bind(user.userId).first<{ role: string }>();
  if (member?.role !== "admin") notFound();
  return <main className="privacy-sheet"><Link href="/espace">← Espace membre</Link><h1>Campagnes publicitaires</h1>
    <p>Vente directe d’emplacements, sans régie externe ni suivi des membres. Les publicités sont affichées uniquement sur la formule Gratuit, jamais sur Essentiel ou Libre.</p>
    <CampaignManager />
  </main>;
}
