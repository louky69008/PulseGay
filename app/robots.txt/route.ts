import { siteUrl } from "../../lib/seo";

export const dynamic = "force-static";

export function GET() {
  const base = siteUrl();
  const body = `User-agent: *
Allow: /
Allow: /after-d-after
Allow: /salons
Allow: /a-propos
Allow: /abonnement
Allow: /partenaires
Allow: /cgu
Allow: /confidentialite
Allow: /mentions-legales
Disallow: /espace
Disallow: /administration
Disallow: /aide
Disallow: /connexion
Disallow: /inscription
Disallow: /verifier-email
Disallow: /mot-de-passe-oublie
Disallow: /reinitialiser
Disallow: /api/
Disallow: /signin-with-chatgpt
Disallow: /signout-with-chatgpt
Disallow: /callback

Sitemap: ${base}/sitemap.xml
Host: ${base}
`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
