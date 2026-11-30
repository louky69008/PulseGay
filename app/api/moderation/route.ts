import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { canAccessModeration, removeReportedMessage } from "../../../lib/moderation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  const cache = { "Cache-Control": "private, no-store" };
  if (
    !canAccessModeration(user, env.PULSEGAY_MODERATOR_EMAIL) ||
    request.headers.get("Origin") !== new URL(request.url).origin
  ) {
    return new Response(null, { status: 403, headers: cache });
  }
  if (!env.DB) return new Response(null, { status: 503, headers: cache });
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400, headers: cache });
  const id = form.get("id");
  const action = form.get("action");
  if (
    typeof id !== "string" ||
    !/^[\da-f-]{36}$/i.test(id) ||
    (action !== "resolve" && action !== "remove" && action !== "suspend")
  ) {
    return new Response(null, { status: 400, headers: cache });
  }

  const now = new Date().toISOString();
  const resolve = env.DB.prepare(
    "UPDATE reports SET resolved_at=? WHERE id=? AND resolved_at IS NULL",
  ).bind(now, id);

  if (action === "suspend") {
    const report = await env.DB.prepare(
      "SELECT kind,target_id FROM reports WHERE id=? AND resolved_at IS NULL",
    )
      .bind(id)
      .first<{ kind: string; target_id: string }>();
    if (report?.kind !== "member") {
      return new Response(null, { status: 409, headers: cache });
    }
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE members SET suspended_at=?1,session_version=session_version+1
         WHERE id=?2 AND id<>?3 AND suspended_at IS NULL
           AND EXISTS (SELECT 1 FROM reports WHERE id=?4 AND kind='member' AND resolved_at IS NULL)`,
      ).bind(now, report.target_id, user!.userId, id),
      resolve,
    ]);
    return new Response(null, {
      status: 303,
      headers: { ...cache, Location: "/administration/signalements" },
    });
  }

  if (action === "remove") {
    const report = await env.DB.prepare(
      "SELECT kind,target_id FROM reports WHERE id=? AND resolved_at IS NULL",
    )
      .bind(id)
      .first<{ kind: string; target_id: string }>();
    if (report?.kind === "message") {
      await removeReportedMessage(env.DB, id, report.target_id, now);
    } else if (report?.kind === "chill") {
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE chills SET cancelled_at=? WHERE id=? AND cancelled_at IS NULL AND EXISTS
          (SELECT 1 FROM reports WHERE id=? AND resolved_at IS NULL)`,
        ).bind(now, report.target_id, id),
        resolve,
      ]);
    } else {
      return new Response(null, { status: 409, headers: cache });
    }
  } else {
    await resolve.run();
  }
  return new Response(null, {
    status: 303,
    headers: { ...cache, Location: "/administration/signalements" },
  });
}
