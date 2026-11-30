import type { Metadata } from "next";
import "./globals.css";
import { InstallHint } from "./components/install-hint";

export const metadata: Metadata = {
  title: "PulseGay — Salons et After d’After",
  description:
    "Découvre les salons PulseGay et les annonces After d’After entre adultes. Propose une soirée, publie une recherche et échange en privé.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "PulseGay", statusBarStyle: "default" },
  icons: {
    icon: "/pulse-192.png",
    shortcut: "/pulse-192.png",
    apple: "/pulse-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <InstallHint />
        {children}
      </body>
    </html>
  );
}
