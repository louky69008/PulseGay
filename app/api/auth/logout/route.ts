import { clearSessionCookieHeader } from "../../../../lib/session";

export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function endpoint(request: Request) {
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        ...responseHeaders,
        "Set-Cookie": clearSessionCookieHeader(),
      },
    },
  );
}

export const POST = endpoint;
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/app/api/auth/logout/route.ts"