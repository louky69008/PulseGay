import { env } from "../../../../../runtime/environment";
import { confirmPasswordReset } from "../../../../lib/password-reset";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!env.DB) {
    return Response.json({ error: "La base PulseGay est momentanément indisponible." }, {
      status: 503, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  }
  return confirmPasswordReset(request, env.DB);
}
