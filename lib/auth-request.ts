type Row = Record<string, string | number | null>;
export type AuthStatement = {
  bind(...values: (string | number | null)[]): AuthStatement;
  first<T = Row>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
};
export type AuthDatabase = {
  prepare(sql: string): AuthStatement;
  batch(statements: AuthStatement[]): Promise<{ meta: { changes: number } }[]>;
};

export const authResponseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function hashAuthToken(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function newAuthToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function readAuthJson(request: Request) {
  if (request.method !== "POST" ||
      request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function clientAttemptKey(request: Request, email?: string) {
  const ip =
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const mail = email?.trim().toLowerCase() ?? "";
  return mail ? `auth:${ip}:${mail}` : `auth:${ip}`;
}

/** Limite brute-force : maxPerMinute / maxPerHour par clé (IP+email). */
export async function consumeAuthRateLimit(
  db: AuthDatabase,
  key: string,
  maxPerMinute = 5,
  maxPerHour = 30,
) {
  const now = Date.now();
  const minuteAgo = new Date(now - 60_000).toISOString();
  const hourAgo = new Date(now - 3_600_000).toISOString();
  try {
    await db.prepare("DELETE FROM auth_attempts WHERE created_at<?").bind(hourAgo).run();
    const minute = await db
      .prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=?1 AND created_at>=?2")
      .bind(key, minuteAgo)
      .first<{ n: number }>();
    if (Number(minute?.n ?? 0) >= maxPerMinute) return false;
    const hour = await db
      .prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE attempt_key=?1 AND created_at>=?2")
      .bind(key, hourAgo)
      .first<{ n: number }>();
    if (Number(hour?.n ?? 0) >= maxPerHour) return false;
    await db
      .prepare("INSERT INTO auth_attempts (id,attempt_key,created_at) VALUES (?1,?2,?3)")
      .bind(crypto.randomUUID(), key, new Date(now).toISOString())
      .run();
    return true;
  } catch {
    // Table absente / D1 indispo : fail open pour ne pas bloquer le login légitime.
    return true;
  }
}

/** Quotas anti-spam des actions Pulse (réutilise auth_attempts). Fail open si table absente. */
export async function consumePulseActionLimit(
  db: AuthDatabase,
  memberId: string,
  action: string,
  maxPerMinute: number,
  maxPerHour: number,
) {
  return consumeAuthRateLimit(db, `pulse:${action}:${memberId}`, maxPerMinute, maxPerHour);
}

export const PULSE_ACTION_LIMITS: Record<string, [number, number]> = {
  like: [30, 200],
  create: [5, 20],
  edit: [10, 40],
  apply: [15, 80],
  decide: [40, 200],
  send: [40, 400],
  report: [8, 30],
  block: [20, 100],
  room: [20, 100],
  profile: [12, 60],
  delete: [5, 15],
  "save-phrase": [20, 100],
};

export async function hashEmailForBlock(email: string) {
  return hashAuthToken(email.trim().toLowerCase());
}
