import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { readSessionUserId } from "../lib/session";
import { requireVerifiedEmail } from "../lib/launch";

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

async function sessionUser(): Promise<ChatGPTUser | null> {
  try {
    const requestHeaders = await headers();
    const { env } = await import("cloudflare:workers");
    if (!env?.DB) return null;
    const cookieHeader = requestHeaders.get("cookie") ?? "";
    const sessionUserId = await readSessionUserId(
      new Request("http://local", { headers: { cookie: cookieHeader } }),
      env.DB,
      requireVerifiedEmail(env),
    );
    if (!sessionUserId) return null;
    const member = await env.DB.prepare(
      "SELECT id, pseudo, email, role FROM members WHERE id=?",
    )
      .bind(sessionUserId)
      .first<{ id: string; pseudo: string; email: string | null; role: string }>();
    if (!member) return null;
    return {
      userId: member.id,
      displayName: member.pseudo,
      email: member.email ?? "",
      fullName: null,
      role: member.role ?? "member",
    };
  } catch {
    return null;
  }
}

async function oaiUser(): Promise<ChatGPTUser | null> {
  try {
    const { env } = await import("cloudflare:workers");
    // Les headers OAI ne sont fiables que derrière l’edge Sites qui les injecte.
    if (env?.PULSEGAY_TRUST_OAI_HEADERS !== "true") return null;
  } catch {
    return null;
  }

  const requestHeaders = await headers();
  const userId = requestHeaders.get(USER_ID_HEADER);
  const email = requestHeaders.get(USER_EMAIL_HEADER);
  if (!userId || !email) return null;

  const encodedFullName = requestHeaders.get(USER_FULL_NAME_HEADER);
  const fullName =
    encodedFullName &&
    requestHeaders.get(USER_FULL_NAME_ENCODING_HEADER) === PERCENT_ENCODED_UTF8
      ? safeDecodeURIComponent(encodedFullName)
      : null;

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
    // Hors contexte Worker
  }

  return {
    userId,
    displayName: fullName ?? email,
    email,
    fullName,
    role,
  };
}

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  // Session cookie d’abord — non spoofable depuis le navigateur si Secure/HttpOnly.
  const fromSession = await sessionUser();
  if (fromSession) return fromSession;
  return oaiUser();
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;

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
