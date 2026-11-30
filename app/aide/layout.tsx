import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aide & support",
  robots: { index: false, follow: false },
};

export default function AideLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
