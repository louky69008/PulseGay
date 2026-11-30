import { env } from "cloudflare:workers";
import Link from "next/link";
import { opsDashboard } from "../../lib/moderation";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Centre ops · PulseGay",
  robots: { index: false, follow: false },
};

export default async function AdministrationHome() {
  if (!env.DB) {
    return (
      <>
        <h1>Centre opérationnel</h1>
        <p className="ops-lead">Base indisponible.</p>
      </>
    );
  }
  const stats = await opsDashboard(env.DB);
  return (
    <>
      <h1>Centre opérationnel</h1>
      <p className="ops-lead">
        Pilotage quotidien : signalements, suspensions, support client et publicités
        intégrées à la découverte.
      </p>
      <div className="ops-stats">
        <div className="ops-stat">
          <strong>{stats?.members ?? 0}</strong>
          <span>Membres</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.suspended ?? 0}</strong>
          <span>Suspendus</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.open_reports ?? 0}</strong>
          <span>Signalements ouverts</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.open_tickets ?? 0}</strong>
          <span>Tickets support</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.chills ?? 0}</strong>
          <span>Annonces à venir</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.after_listings ?? 0}</strong>
          <span>After d’After</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.room_trans ?? 0}</strong>
          <span>Salon Trans/Trav</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.room_pompeurs ?? 0}</strong>
          <span>Salon Pompeurs</span>
        </div>
        <div className="ops-stat">
          <strong>{stats?.active_ads ?? 0}</strong>
          <span>Pubs actives</span>
        </div>
      </div>
      <section className="ops-panel">
        <h2>Accès rapides</h2>
        <div className="ops-actions">
          <Link className="button button-gradient" href="/administration/signalements">
            Traiter les signalements
          </Link>
          <Link className="button button-outline" href="/administration/membres">
            Gérer les membres
          </Link>
          <Link className="button button-outline" href="/administration/support">
            Support client
          </Link>
          <Link className="button button-outline" href="/administration/publicites">
            Campagnes pubs
          </Link>
        </div>
      </section>
    </>
  );
}
