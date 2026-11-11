import { exampleAccess } from "../access";
import portraitSheet from "./planche.webp?inline";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await exampleAccess();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (status !== 200) return new Response(null, { status, headers });

  const data = atob(portraitSheet.slice(portraitSheet.indexOf(",") + 1));
  const bytes = Uint8Array.from(data, (byte) => byte.charCodeAt(0));
  return new Response(bytes, {
    headers: { ...headers, "Content-Type": "image/webp" },
  });
}
