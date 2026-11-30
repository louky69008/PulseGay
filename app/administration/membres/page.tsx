import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { canAdministrate } from "../../../lib/roles";
import { MembersDesk } from "./members-desk";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Membres · Centre ops PulseGay",
  robots: { index: false, follow: false },
};

export default async function MembresPage() {
  const user = await getChatGPTUser();
  return (
    <>
      <h1>Membres</h1>
      <p className="ops-lead">
        Recherche, suspension et (admins) changement de rôle. Une suspension coupe
        l’accès immédiatement.
      </p>
      <MembersDesk canChangeRoles={canAdministrate(user?.role)} />
    </>
  );
}
