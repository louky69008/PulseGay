import express from "express";
import fs from "node:fs";
import path from "node:path";
import { handlers } from "./handlers";
import { requestContext } from "./request-context";
import { env } from "./environment";
import { databaseMode } from "./database";
import { getChatGPTUser } from "./session-user";
import { isModerator, reportQueue } from "../product/lib/moderation";
import { isSiteDesigner } from "../product/app/espace/owner";
import { ageOf } from "../product/lib/pulse";

const recoveryPortraitIds = new Set(["yanis", "minh", "bastien", "malik", "sam", "leon"]);

export const importedRouter = express.Router();
// Raw bytes preserve JSON, multipart uploads, and URL-encoded moderation forms.
importedRouter.use(express.raw({ type: () => true, limit: "30mb" }));
importedRouter.use(async (req, res, next) => {
  const endpoint = handlers[req.path];
  const portrait = req.path === "/api/example-portraits" || req.path === "/espace/exemples/portraits";
  const special = req.path === "/api/page-context" || portrait;
  if (!endpoint && !special) return next();
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    const protocol = req.get("x-forwarded-proto")?.split(",")[0] ?? req.protocol;
    const url = `${protocol}://${req.get("host")}${req.originalUrl}`;
    const request = new Request(url, {
      method: req.method,
      headers,
      ...(!["GET", "HEAD"].includes(req.method) ? { body: req.body?.length ? req.body : undefined } : {}),
    });
    const response = await requestContext.run(request, async () => {
      if (special) {
        const user = await getChatGPTUser();
        const designer = isSiteDesigner(user?.email, env.PULSEGAY_OWNER_EMAIL);
        const moderator = isModerator(user?.email, env.PULSEGAY_MODERATOR_EMAIL);
        const profile = user ? await env.DB.prepare("SELECT birthdate,consent_at FROM members WHERE id=?").bind(user.userId).first() : null;
        const memberAccess = !user ? 401 : designer || (profile?.consent_at && ageOf(profile.birthdate) >= 18) ? 200 : 403;
        if (portrait) {
          const imageHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
          if (memberAccess !== 200) return new Response(null, { status: memberAccess, headers: imageHeaders });
          const id = request.url ? new URL(request.url).searchParams.get("id") : null;
          if (id !== null && !recoveryPortraitIds.has(id)) return new Response(null, { status: 404, headers: imageHeaders });
          const asset = id === null ? "planche.webp" : `${id}.webp`;
          const bytes = fs.readFileSync(path.resolve(import.meta.dirname, "../src/product/app/espace/exemples/portraits", asset));
          return new Response(bytes, { headers: { ...imageHeaders, "Content-Type": "image/webp" } });
        }
        const queue = moderator ? await reportQueue(env.DB) : { results: [] };
        const stats = moderator ? await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM members) AS members,
          (SELECT COUNT(*) FROM chills WHERE cancelled_at IS NULL AND starts_at > ?) AS chills,
          (SELECT COUNT(*) FROM reports WHERE resolved_at IS NULL) AS open`).bind(new Date().toISOString()).first() : null;
        return Response.json({ user, designer, moderator, memberAccess, queue, stats, databaseMode }, { headers: { "Cache-Control": "private, no-store" } });
      }
      const handler = endpoint[req.method];
      return handler ? handler(request) : new Response(null, { status: 405 });
    });
    res.status(response.status);
    response.headers.forEach((value: string, key: string) => { if (key !== "set-cookie") res.setHeader(key, value); });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    req.log.error({ err: error }, "Imported request failed");
    res.status(500).json({ error: "Le service est momentanément indisponible." });
  }
});
