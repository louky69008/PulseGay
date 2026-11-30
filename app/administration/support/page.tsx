import { SupportDesk } from "./support-desk";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Support · Centre ops PulseGay",
  robots: { index: false, follow: false },
};

export default function SupportPage() {
  return (
    <>
      <h1>Support client</h1>
      <p className="ops-lead">
        Tickets envoyés depuis l’aide membre. Traite, annote, résous ou ferme.
      </p>
      <SupportDesk />
    </>
  );
}
