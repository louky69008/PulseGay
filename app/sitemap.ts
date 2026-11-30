import type { MetadataRoute } from "next";
import { absoluteUrl } from "../lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/after-d-after", priority: 0.9, changeFrequency: "weekly" },
    { path: "/salons", priority: 0.85, changeFrequency: "weekly" },
    { path: "/a-propos", priority: 0.7, changeFrequency: "monthly" },
    { path: "/abonnement", priority: 0.6, changeFrequency: "monthly" },
    { path: "/partenaires", priority: 0.55, changeFrequency: "monthly" },
    { path: "/cgu", priority: 0.3, changeFrequency: "yearly" },
    { path: "/confidentialite", priority: 0.3, changeFrequency: "yearly" },
    { path: "/mentions-legales", priority: 0.3, changeFrequency: "yearly" },
  ];
  return pages.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: now,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
