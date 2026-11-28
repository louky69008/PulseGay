import type { Metadata } from "next";
import "./globals.css";
import { InstallHint } from "./components/install-hint";

export const metadata: Metadata = {
  title: "PulseGay — Des sorties et des chills en groupe",
  description:
    "Rencontre d’autres hommes gays et bis autour de sorties et de chills en groupe. Propose une idée, rejoins un événement et vis le moment.",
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
