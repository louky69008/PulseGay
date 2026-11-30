import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/seo";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/after-d-after", "/salons", "/a-propos", "/abonnement", "/partenaires", "/cgu", "/confidentialite", "/mentions-legales"],
        disallow: [
          "/espace",
          "/administration",
          "/aide",
          "/connexion",
          "/inscription",
          "/verifier-email",
          "/mot-de-passe-oublie",
          "/reinitialiser",
          "/api/",
          "/signin-with-chatgpt",
          "/signout-with-chatgpt",
          "/callback",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
