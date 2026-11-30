import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./liquid-glass.css";
import { InstallHint } from "./components/install-hint";
import { AgeGate } from "./components/age-gate";
import { LiquidGlassRoot } from "./components/liquid-glass-root";
import {
  SITE_DEFAULT_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  absoluteUrl,
  siteUrl,
} from "../lib/seo";

export const viewport: Viewport = {
  themeColor: "#faf8ff",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "PulseGay" }],
  creator: "PulseGay",
  keywords: [
    "PulseGay",
    "rencontres gay",
    "sorties gay",
    "soirée appartement gay",
    "After d’After",
    "chill gay",
    "communauté gay France",
    "hommes gays bis francophones",
  ],
  category: "lifestyle",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  icons: {
    icon: "/pulse-192.png",
    shortcut: "/pulse-192.png",
    apple: "/pulse-192.png",
  },
  alternates: {
    canonical: "/",
    languages: { "fr-FR": "/" },
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: absoluteUrl("/"),
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/pulse-512.png",
        width: 512,
        height: 512,
        alt: "PulseGay",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DEFAULT_DESCRIPTION,
    images: ["/pulse-512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <LiquidGlassRoot />
        <AgeGate />
        <InstallHint />
        {children}
      </body>
    </html>
  );
}
