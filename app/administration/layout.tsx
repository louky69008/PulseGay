import { env } from "cloudflare:workers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChatGPTUser } from "../chatgpt-auth";
import { canAccessOps, canAccessAdsAdmin } from "../../lib/ops-access";
import "./ops.css";

export const dynamic = "force-dynamic";

const LINKS = [
  { href: "/administration", label: "Tableau de bord" },
  { href: "/administration/signalements", label: "Signalements" },
  { href: "/administration/membres", label: "Membres" },
  { href: "/administration/support", label: "Support" },
  { href: "/administration/publicites", label: "Publicités", adminOnly: true },
] as const;

export default async function AdministrationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getChatGPTUser();
  if (!canAccessOps(user, env.PULSEGAY_MODERATOR_EMAIL)) notFound();
  const ads = canAccessAdsAdmin(user);

  return (
    <div className="ops-shell">
      <header className="ops-nav">
        <Link className="ops-brand" href="/administration">
          PulseGay · Centre ops
        </Link>
        <nav className="ops-links" aria-label="Centre opérationnel">
          {LINKS.filter((link) => !("adminOnly" in link && link.adminOnly) || ads).map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
          <Link href="/espace">Espace membre</Link>
        </nav>
      </header>
      <div className="ops-main">{children}</div>
    </div>
  );
}
