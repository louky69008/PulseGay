import { useEffect, type AnchorHTMLAttributes, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link as WouterLink, Redirect, useLocation, useSearch } from "wouter";

/** Compatibilité locale avec next/navigation et next/link (sans dépendance Next). */
export function useRouter() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => navigate(href, { replace: true }),
    refresh: () => {
      // Authentication changed: discard the former anonymous/user-scoped cache
      // before mounting protected routes, rather than redirecting on stale identity.
      queryClient.clear();
    },
    back: () => window.history.back(),
  };
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(useSearch());
}

export function RedirectTo({ href }: { href: string }) {
  return <Redirect to={href} replace />;
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
};

export default function Link({ href, children, ...rest }: LinkProps) {
  return (
    <WouterLink href={href} {...rest}>
      {children}
    </WouterLink>
  );
}

/** Équivalent client de l’export `metadata` des pages Next. */
export function usePageMeta(title: string, noindex = false) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    let robots: HTMLMetaElement | null = null;
    let previousRobots: string | null = null;
    if (noindex) {
      robots = document.querySelector('meta[name="robots"]');
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
      }
      previousRobots = robots.content;
      robots.content = "noindex, nofollow";
    }
    return () => {
      document.title = previous;
      if (robots) robots.content = previousRobots ?? "index, follow";
    };
  }, [title, noindex]);
}

export function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local") return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function signInPath(returnTo: string): string {
  return `/connexion?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`;
}
