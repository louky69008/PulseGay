import { absoluteUrl } from "../../lib/seo";

export const dynamic = "force-static";

const pages: Array<{ path: string; priority: string; changefreq: string }> = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/after-d-after", priority: "0.9", changefreq: "weekly" },
  { path: "/salons", priority: "0.85", changefreq: "weekly" },
  { path: "/a-propos", priority: "0.7", changefreq: "monthly" },
  { path: "/abonnement", priority: "0.6", changefreq: "monthly" },
  { path: "/partenaires", priority: "0.55", changefreq: "monthly" },
  { path: "/cgu", priority: "0.3", changefreq: "yearly" },
  { path: "/confidentialite", priority: "0.3", changefreq: "yearly" },
  { path: "/mentions-legales", priority: "0.3", changefreq: "yearly" },
];

export function GET() {
  const now = new Date().toISOString();
  const urls = pages
    .map(
      (page) => `  <url>
    <loc>${absoluteUrl(page.path)}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
    )
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
