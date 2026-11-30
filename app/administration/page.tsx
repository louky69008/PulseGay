import { env } from "cloudflare:workers";
import { notFound } from "next/navigation";
import { getChatGPTUser } from "../chatgpt-auth";
import { isModerator, reportQueue } from "../../lib/moderation";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Modération · PulseGay",
  robots: { index: false, follow: false },
};

export default async function Administration() {
  const user = await getChatGPTUser();
  if (!isModerator(user?.email, env.PULSEGAY_MODERATOR_EMAIL)) notFound();
  if (!env.DB)
    return (
      <main className="privacy-sheet">
        <h1>Modération</h1>
        <p>Base indisponible.</p>
      </main>
    );
  const [queue, stats] = await Promise.all([
    reportQueue(env.DB),
    env.DB.prepare(
      `SELECT
      (SELECT COUNT(*) FROM members) AS members,
      (SELECT COUNT(*) FROM chills WHERE cancelled_at IS NULL AND starts_at > ?) AS chills,
      (SELECT COUNT(*) FROM reports WHERE resolved_at IS NULL) AS open
    `,
    )
      .bind(new Date().toISOString())
      .first<{ members: number; chills: number; open: number }>(),
  ]);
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
