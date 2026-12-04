import { type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { ErrorBoundary } from "@/components/error-boundary";
import { usePageMeta } from "@/lib/navigation";
import NotFound from "@/pages/not-found";
import { InstallHint } from "./app/components/install-hint";
import Home from "./app/page";
import Abonnement, { metadata as abonnementMeta } from "./app/abonnement/page";
import Administration from "./app/administration/page";
import Publicites from "./app/administration/publicites/page";
import Conditions, { metadata as cguMeta } from "./app/cgu/page";
import Confidentialite, { metadata as confidentialiteMeta } from "./app/confidentialite/page";
import ConnexionPage from "./app/connexion/page";
import Espace from "./app/espace/page";
import Carte from "./app/espace/carte/page";
import Exemples from "./app/espace/exemples/page";
import InscriptionPage from "./app/inscription/page";
import MentionsLegales, { metadata as mentionsMeta } from "./app/mentions-legales/page";
import MotDePasseOublie from "./app/mot-de-passe-oublie/page";
import Partenaires, { metadata as partenairesMeta } from "./app/partenaires/page";
import Reinitialiser from "./app/reinitialiser/page";
import VerifierEmail from "./app/verifier-email/page";

const queryClient = new QueryClient();

const DEFAULT_TITLE = "PulseGay — Salons et After d’After";

type Meta = { title: string; robots?: { index: boolean; follow: boolean } };

function withMeta(Page: ComponentType, meta: Meta | null): ComponentType {
  return function MetaPage() {
    usePageMeta(meta?.title ?? DEFAULT_TITLE, meta?.robots?.index === false);
    return <Page />;
  };
}

const routes: Array<[string, ComponentType]> = [
  ["/", withMeta(Home, null)],
  ["/abonnement", withMeta(Abonnement, abonnementMeta)],
  ["/administration", Administration],
  ["/administration/publicites", Publicites],
  ["/cgu", withMeta(Conditions, cguMeta)],
  ["/confidentialite", withMeta(Confidentialite, confidentialiteMeta)],
  ["/connexion", withMeta(ConnexionPage, null)],
  ["/espace", Espace],
  ["/espace/carte", Carte],
  ["/espace/exemples", Exemples],
  ["/inscription", withMeta(InscriptionPage, null)],
  ["/mentions-legales", withMeta(MentionsLegales, mentionsMeta)],
  ["/mot-de-passe-oublie", withMeta(MotDePasseOublie, null)],
  ["/partenaires", withMeta(Partenaires, partenairesMeta)],
  ["/reinitialiser", withMeta(Reinitialiser, null)],
  ["/verifier-email", withMeta(VerifierEmail, null)],
];

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        {routes.map(([path, component]) => (
          <Route key={path} path={path} component={component} />
        ))}
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <InstallHint />
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
