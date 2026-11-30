import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { readSessionUserId } from "../lib/session";

export type ChatGPTUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
  role: string;
};

const USER_ID_HEADER = "oai-authenticated-user-id";
const USER_EMAIL_HEADER = "oai-authenticated-user-email";
const USER_FULL_NAME_HEADER = "oai-authenticated-user-full-name";
const USER_FULL_NAME_ENCODING_HEADER =
  "oai-authenticated-user-full-name-encoding";
const PERCENT_ENCODED_UTF8 = "percent-encoded-utf-8";
const SIGN_IN_PATH = "/signin-with-chatgpt";
const SIGN_OUT_PATH = "/signout-with-chatgpt";
const CALLBACK_PATH = "/callback";

const DESIGNER_PREVIEW_USER_ID = "loic-designer";
const DESIGNER_PREVIEW_PSEUDO = "Loïc";

function designerPreviewUser(
  ownerEmail: string | undefined,
): ChatGPTUser {
  const email = ownerEmail?.trim() || "loic@pulsegay.local";
  return {
    userId: DESIGNER_PREVIEW_USER_ID,
    displayName: DESIGNER_PREVIEW_PSEUDO,
    email,
    fullName: DESIGNER_PREVIEW_PSEUDO,
    role: "admin",
  };
}

async function designerPreviewIfEnabled(): Promise<ChatGPTUser | null> {
  // Local designer mode: always inject Loïc admin (no /connexion redirect).
  // Also honors PULSEGAY_DESIGNER_PREVIEW=true|1 when present.
  let ownerEmail: string | undefined;
  let flagged = true;
  try {
    const { env } = await import("cloudflare:workers");
    ownerEmail = env?.PULSEGAY_OWNER_EMAIL;
    const raw = env?.PULSEGAY_DESIGNER_PREVIEW;
    if (raw != null && raw !== "") {
      flagged = raw === "true" || raw === "1";
    }
  } catch {
    ownerEmail = process.env.PULSEGAY_OWNER_EMAIL;
    const raw = process.env.PULSEGAY_DESIGNER_PREVIEW;
    if (raw != null && raw !== "") {
      flagged = raw === "true" || raw === "1";
    }
  }
  return flagged ? designerPreviewUser(ownerEmail) : null;
}

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  const requestHeaders = await headers();
  const userId = requestHeaders.get(USER_ID_HEADER);
  const email = requestHeaders.get(USER_EMAIL_HEADER);
  if (userId && email) {
    const encodedFullName = requestHeaders.get(USER_FULL_NAME_HEADER);
    const fullName =
      encodedFullName &&
      requestHeaders.get(USER_FULL_NAME_ENCODING_HEADER) === PERCENT_ENCODED_UTF8
        ? safeDecodeURIComponent(encodedFullName)
        : null;

    // Fetch role from DB
    let role = "member";
    try {
      const { env } = await import("cloudflare:workers");
      if (env?.DB) {
        const member = await env.DB.prepare("SELECT role FROM members WHERE id = ?")
          .bind(userId)
          .first<{ role: string }>();
        if (member?.role) role = member.role;
      }
    } catch {
      // Not in worker context
    }

    return {
      userId,
      displayName: fullName ?? email,
      email,
      fullName,
      role,
    };
  }

  // Session par e-mail/mot de passe (authentification autonome).
  try {
    const { env } = await import("cloudflare:workers");
    if (env?.DB) {
      const cookieHeader = requestHeaders.get("cookie") ?? "";
      const sessionUserId = await readSessionUserId(
        new Request("http://local", { headers: { cookie: cookieHeader } }),
        env.DB,
        env.PULSEGAY_REQUIRE_VERIFIED_EMAIL === "true",
      );
      if (sessionUserId) {
        const member = await env.DB.prepare(
          "SELECT id, pseudo, email, role FROM members WHERE id=?",
        )
          .bind(sessionUserId)
          .first<{ id: string; pseudo: string; email: string | null; role: string }>();
        if (member) {
          return {
            userId: member.id,
            displayName: member.pseudo,
            email: member.email ?? "",
            fullName: null,
            role: member.role ?? "member",
          };
        }
      }
    }
  } catch {
    // fall through to designer preview
  }

  return designerPreviewIfEnabled();
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;

  const previewUser = await designerPreviewIfEnabled();
  if (previewUser) return previewUser;

  redirect(`/connexion?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`);
}

export function chatGPTSignInPath(returnTo: string): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function chatGPTSignOutPath(returnTo = "/"): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local") return "/";
  if (isReservedAuthPath(url.pathname)) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

function isReservedAuthPath(pathname: string): boolean {
  return (
    pathname === SIGN_IN_PATH ||
    pathname === SIGN_OUT_PATH ||
    pathname === CALLBACK_PATH
  );
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
