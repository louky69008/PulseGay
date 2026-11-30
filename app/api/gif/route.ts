import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, max-age=300",
  "X-Content-Type-Options": "nosniff",
};

type TenorMedia = { gif?: { url?: string }; tinygif?: { url?: string } };
type TenorResult = { id?: string; content_description?: string; media_formats?: TenorMedia };

function isAllowedTenorUrl(value: string) {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "media.tenor.com" || host.endsWith(".tenor.com");
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) {
    return Response.json({ error: "Connecte-toi à PulseGay pour continuer." }, { status: 401, headers });
  }
  const key = (env as { TENOR_API_KEY?: string }).TENOR_API_KEY?.trim();
  if (!key) {
    return Response.json(
      { gifs: [], error: "La bibliothèque de GIF n’est pas configurée." },
      { status: 503, headers },
    );
  }
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const endpoint = new URL(
    query
      ? "https://tenor.googleapis.com/v2/search"
      : "https://tenor.googleapis.com/v2/featured",
  );
  endpoint.searchParams.set("key", key);
  endpoint.searchParams.set("limit", "24");
  endpoint.searchParams.set("media_filter", "gif,tinygif");
  endpoint.searchParams.set("locale", "fr_FR");
  if (query) endpoint.searchParams.set("q", query);

  try {
    const response = await fetch(endpoint, { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`Tenor ${response.status}`);
    const data = (await response.json()) as { results?: TenorResult[] };
    const gifs = (data.results ?? [])
      .map((result) => ({
        id: String(result.id ?? ""),
        description: String(result.content_description ?? "GIF"),
        url: result.media_formats?.gif?.url ?? "",
        preview: result.media_formats?.tinygif?.url ?? result.media_formats?.gif?.url ?? "",
      }))
      .filter((gif) => isAllowedTenorUrl(gif.url) && isAllowedTenorUrl(gif.preview));
    return Response.json({ gifs }, { headers });
  } catch {
    return Response.json(
      { gifs: [], error: "La bibliothèque de GIF est momentanément indisponible." },
      { status: 502, headers },
    );
  }
}
