const SESSION_COOKIE = "pulsegay_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

async function getSessionSecret(): Promise<string> {
  try {
    const { env } = await import("cloudflare:workers");
    const secret = (env as Record<string, unknown>)?.PULSEGAY_SESSION_SECRET;
    if (secret) return String(secret);
  } catch {
    // Hors worker : on retombe sur l'environnement du process.
  }
  const fromProcess = process.env.PULSEGAY_SESSION_SECRET;
  if (fromProcess) return fromProcess;
  if (process.env.NODE_ENV === "production") {
    throw new Error("PULSEGAY_SESSION_SECRET est obligatoire en production.");
  }
  return "pulsegay-dev-session-secret-change-me";
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice(0, (4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function timingSafeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i]! ^ right[i]!;
  return diff === 0;
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return base64UrlEncode(new Uint8Array(signature));
}

export async function createSessionToken(userId: string, sessionVersion = 0): Promise<string> {
  const payload = JSON.stringify({ userId, sessionVersion, iat: Date.now() });
  const encoded = base64UrlEncode(new TextEncoder().encode(payload));
  const signature = await hmacSign(encoded, await getSessionSecret());
  return `${encoded}.${signature}`;
}

type Session = { userId: string; sessionVersion: number };

async function verifiedSession(token: string): Promise<Session | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = await hmacSign(parts[0]!, await getSessionSecret());
  if (!timingSafeEqual(expected, parts[1]!)) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]!)));
    if (typeof payload?.userId !== "string") return null;
    if (typeof payload?.iat !== "number" || !Number.isFinite(payload.iat)) return null;
    if (payload.iat > Date.now() || Date.now() - payload.iat > SESSION_MAX_AGE * 1000) return null;
    const sessionVersion = payload.sessionVersion ?? 0;
    if (!Number.isInteger(sessionVersion) || sessionVersion < 0) return null;
    return { userId: payload.userId, sessionVersion };
  } catch {
    return null;
  }
}

export function sessionCookieHeader(token: string, secure = process.env.NODE_ENV === "production"): string {
  const locked = secure ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${locked}`;
}

export function clearSessionCookieHeader(secure = process.env.NODE_ENV === "production"): string {
  const locked = secure ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${locked}`;
}

export async function verifySessionToken(token: string): Promise<string | null> {
  return (await verifiedSession(token))?.userId ?? null;
}

type SessionDatabase = {
  prepare(sql: string): {
    bind(...values: string[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta: { changes: number } }>;
    };
  };
};

export async function readSessionUserId(request: Request, db: SessionDatabase, requireVerifiedEmail = false): Promise<string | null> {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;
  const token = match.slice(SESSION_COOKIE.length + 1);
  const session = await verifiedSession(token);
  if (!session) return null;
  const member = await db.prepare("SELECT session_version,email_verified_at,suspended_at FROM members WHERE id=?")
    .bind(session.userId).first<{ session_version: number; email_verified_at: string | null; suspended_at: string | null }>();
  if (!member || member.session_version !== session.sessionVersion) return null;
  if (member.suspended_at) return null;
  if (requireVerifiedEmail && !member.email_verified_at) return null;
  return session.userId;
}

/** Invalide toutes les sessions du membre (logout / ban). */
export async function bumpSessionVersion(db: SessionDatabase, userId: string) {
  await db.prepare("UPDATE members SET session_version=session_version+1 WHERE id=?")
    .bind(userId)
    .run();
}
