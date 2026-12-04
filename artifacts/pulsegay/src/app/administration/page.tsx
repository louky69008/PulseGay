import { usePageMeta } from "@/lib/navigation";
import { usePageContext } from "@/lib/page-context";
import NotFound from "@/pages/not-found";

export default function Administration() {
  usePageMeta("Modération · PulseGay", true);
  const context = usePageContext();
  if (context.isPending) return null;
  if (!context.data?.moderator) return <NotFound />;
  if (context.data.databaseMode === false || context.data.databaseMode === "unavailable")
    return (
      <main className="privacy-sheet">
        <h1>Modération</h1>
        <p>Base indisponible.</p>
      </main>
    );
  const { queue, stats } = context.data;
  return (
    <main className="privacy-sheet">
      <a href="/espace">← Espace membre</a>
      <h1>Modération</h1>
      <p>
        {stats?.members ?? 0} membres · {stats?.chills ?? 0} chills à venir ·{" "}
        {stats?.open ?? 0} signalements à traiter
      </p>
      <h2>Signalements</h2>
      {!queue.results.length && <p>Aucun signalement.</p>}
      {queue.results.map((report) => (
        <article className="moderation-item" key={report.id}>
          <h3>
            {
              { member: "Profil", chill: "Chill", message: "Message" }[
                report.kind
              ]
            }{" "}
            · {report.resolved_at ? "Traité" : "À traiter"}
          </h3>
          <p>{report.subject ?? "Contenu retiré"}</p>
          <p>
            <strong>Motif</strong> {report.reason}
          </p>
          {!report.resolved_at && (
            <form
              className="hero-actions"
              action="/api/moderation"
              method="post"
            >
              <input name="id" type="hidden" value={report.id} />
              <button
                className="button button-outline"
                name="action"
                value="resolve"
                type="submit"
              >
                Classer
              </button>
              {report.subject && report.kind !== "member" && (
                <button
                  className="button button-gradient"
                  name="action"
                  value="remove"
                  type="submit"
                >
                  {report.kind === "chill"
                    ? "Annuler le chill"
                    : "Supprimer le message"}
                </button>
              )}
            </form>
          )}
        </article>
      ))}
    </main>
  );
}
