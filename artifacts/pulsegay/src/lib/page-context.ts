import { useQuery } from "@tanstack/react-query";

export type PageUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
  role: string;
};

export type ReportQueueItem = {
  id: string;
  kind: "member" | "chill" | "message";
  subject: string | null;
  reason: string;
  resolved_at: string | null;
};

export type PageContext = {
  user: PageUser | null;
  designer: boolean;
  moderator: boolean;
  memberAccess: 200 | 401 | 403 | 503;
  queue: { results: ReportQueueItem[] };
  /** Champs demandés au backend pour la page de modération. */
  databaseMode?: string | boolean | null;
  stats?: { members: number; chills: number; open: number } | null;
};

export const PAGE_CONTEXT_KEY = ["page-context"] as const;

export function usePageContext() {
  return useQuery({
    queryKey: PAGE_CONTEXT_KEY,
    queryFn: async (): Promise<PageContext> => {
      const response = await fetch("/api/page-context", { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("Contexte indisponible.");
      return (await response.json()) as PageContext;
    },
    staleTime: 0,
    retry: 1,
  });
}

/** Équivalent de exampleAccess() côté serveur. */
export function exampleAccess(ctx: PageContext): 200 | 401 | 403 | 503 {
  if (!ctx.user) return 401;
  if (ctx.designer) return 200;
  return ctx.memberAccess;
}
