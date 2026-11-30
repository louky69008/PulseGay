import { env } from "cloudflare:workers";
import { reportQueue } from "../../../lib/moderation";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Signalements · Centre ops PulseGay",
  robots: { index: false, follow: false },
};

const KIND_LABEL = { member: "Profil", chill: "Chill", message: "Message" } as const;

export default async function SignalementsPage() {
  if (!env.DB) return <p className="ops-empty">Base indisponible.</p>;
  const queue = await reportQueue(env.DB);

  return (
    <>
      <h1>Signalements</h1>
      <p className="ops-lead">
        Classe, retire le contenu ou suspend le compte signalé. Les suspensions
        invalident immédiatement les sessions.
      </p>
      <section className="ops-panel">
        {!queue.results.length && <p className="ops-empty">Aucun signalement.</p>}
        {queue.results.map((report) => (
          <article className="ops-row" key={report.id}>
            <div className="ops-meta">
              <span className="ops-pill">{KIND_LABEL[report.kind]}</span>
              {report.resolved_at ? (
                <span className="ops-pill ok">Traité</span>
              ) : (
                <span className="ops-pill warn">À traiter</span>
              )}
              {report.target_suspended_at && <span className="ops-pill danger">Compte suspendu</span>}
              <span>{new Date(report.created_at).toLocaleString("fr-FR")}</span>
              <span>par {report.reporter ?? "membre"}</span>
            </div>
            <strong>{report.subject ?? "Contenu retiré"}</strong>
            <p style={{ margin: 0, color: "#6b587c" }}>{report.reason}</p>
            {!report.resolved_at && (
              <form className="ops-actions" action="/api/moderation" method="post">
                <input name="id" type="hidden" value={report.id} />
                <button className="button button-outline" name="action" value="resolve" type="submit">
                  Classer
                </button>
                {report.kind !== "member" && report.subject && (
                  <button className="button button-gradient" name="action" value="remove" type="submit">
                    {report.kind === "chill" ? "Annuler le chill" : "Supprimer le message"}
                  </button>
                )}
                {report.kind === "member" && !report.target_suspended_at && (
                  <button className="button button-gradient" name="action" value="suspend" type="submit">
                    Suspendre le compte
                  </button>
                )}
              </form>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
