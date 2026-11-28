import {
  CHAT_ORDER_OPTIONS,
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  HEALTH_OPTIONS,
  HIV_STATUS_OPTIONS,
  IDENTITY_OPTIONS,
  MEETING_PLACES,
  MORE_GENDER_OPTIONS,
  MORPHOLOGY_OPTIONS,
  NSFW_OPTIONS,
  POSITION_OPTIONS,
  PROTECTION_OPTIONS,
  RELATIONSHIP_OPTIONS,
  TRIBES,
  LOOKING_FOR_OPTIONS,
  parseProfileDetails,
  canViewReadReceipts,
} from "./profile-options.ts";
import { tasteScore } from "./recommandations.ts";
import { isAdmin } from "./roles.ts";
import { callGemini } from "./ai.ts";

/** Durée de validité des photos éphémères dans les discussions (auto-effacement ~10 s). */
export const EPHEMERAL_TTL_MS = 10_000;

/**
 * Nombre maximum de photos éphémères par jour, selon l’abonnement :
 *   - Gratuit (free)   : 2
 *   - Essentiel (plus) : 5
 *   - Sans Limite (gold) et administrateur : illimité
 */
export function ephemeralLimit(tier: string, role: string): number | null {
  if (isAdmin(role)) return null;
  return tier === "plus" ? 5 : 2;
}

/** Nombre de photos éphémères j’ai envoyées aujourd’hui. */
export async function dailyEphemeralCount(db: Database, viewerId: string): Promise<number> {
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS n FROM chat_attachments WHERE sender_id=?1 AND expires_at IS NOT NULL AND substr(created_at,1,10)=date('now')",
    )
    .bind(viewerId)
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/** Phrases personnelles enregistrées par un membre. */
export async function savedPhrases(db: Database, id: string): Promise<string[]> {
  const rows = await db
    .prepare("SELECT phrase FROM member_phrases WHERE member_id=?1 ORDER BY created_at, id")
    .bind(id)
    .all<{ phrase: string }>();
  return rows.results.map((r) => String(r.phrase)).slice(0, 50);
}

/** Photos de profil d’un membre (permanentes, max 6 + vidéo possible). */
export type ProfilePhoto = { id: string; url: string; content_type: string; is_video: boolean };
export async function profilePhotos(db: Database, id: string): Promise<ProfilePhoto[]> {
  const rows = await db
    .prepare(
      "SELECT id, content_type, is_video, order_idx FROM member_photos WHERE member_id=?1 ORDER BY order_idx, created_at LIMIT 7",
    )
    .bind(id)
    .all<{ id: string; content_type: string; is_video: number; order_idx: number }>();
  return rows.results.map((r) => ({
    id: String(r.id),
    url: `/api/member-photo?id=${encodeURIComponent(String(r.id))}`,
    content_type: String(r.content_type),
    is_video: Number(r.is_video) === 1,
  }));
}
export async function profilePhotosByMembers(db: Database, ids: string[]): Promise<Map<string, ProfilePhoto[]>> {
  const result = new Map<string, ProfilePhoto[]>();
  const rows = await db
    .prepare(
      `SELECT member_id, id, content_type, is_video, order_idx FROM member_photos
       WHERE member_id IN (${ids.map(() => "?").join(",")}) ORDER BY member_id, order_idx, created_at LIMIT 120`,
    )
    .bind(...ids)
    .all<{ member_id: string; id: string; content_type: string; is_video: number; order_idx: number }>();
  for (const r of rows.results) {
    const list = result.get(String(r.member_id)) ?? [];
    if (list.length >= 7) continue;
    list.push({
      id: String(r.id),
      url: `/api/member-photo?id=${encodeURIComponent(String(r.id))}`,
      content_type: String(r.content_type),
      is_video: Number(r.is_video) === 1,
    });
    result.set(String(r.member_id), list);
  }
  return result;
}

type Row = Record<string, string | number | null>;
type Body = Record<string, unknown>;
type Statement = {
  bind(...values: (string | number | null)[]): Statement;
  first<T = Row>(): Promise<T | null>;
  all<T = Row>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
};
export type Database = {
  prepare(query: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
};

const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const categories = ["sortie", "soiree", "rassemblement"];
const applicationsCount =
  "(SELECT COUNT(*) FROM applications counted WHERE counted.chill_id = c.id AND counted.status = 'accepted')";
const noBlock = (other: string) =>
  `NOT EXISTS (SELECT 1 FROM blocks bl WHERE (bl.author_id = ?1 AND bl.target_id = ${other}) OR (bl.target_id = ?1 AND bl.author_id = ${other}))`;

class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function paidMessagesUsed(
  query: (sql: string, ...values: (string | number | null)[]) => Statement,
  table: "messages" | "match_messages",
  peerColumn: "application_id" | "recipient_id",
  peerId: string,
  viewerId: string,
  since: unknown,
) {
  const start = typeof since === "string" && since ? since : "1970-01-01T00:00:00.000Z";
  const used = await query(
    `SELECT COUNT(*) AS n FROM ${table} WHERE ${peerColumn}=?1 AND sender_id=?2 AND created_at>=?3`,
    peerId,
    viewerId,
    start,
  ).first<{ n: number }>();
  return Number(used?.n ?? 0) >= 1;
}

async function firstFreeMessage(
  query: (sql: string, ...values: (string | number | null)[]) => Statement,
  table: "messages" | "match_messages",
  peerColumn: "application_id" | "recipient_id",
  peerId: string,
  viewerId: string,
) {
  const used = await query(
    `SELECT COUNT(*) AS n FROM ${table} WHERE ${peerColumn}=?1 AND sender_id=?2`,
    peerId,
    viewerId,
  ).first<{ n: number }>();
  return Number(used?.n ?? 0) === 0;
}

function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

function json(data: unknown, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { ...responseHeaders, ...headers },
  });
}

function isUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function value(data: Body, key: string, label: string, max: number, min = 1) {
  const raw = data[key] ?? "";
  if (typeof raw !== "string") fail(422, `${label} est invalide.`);
  const result = raw.trim();
  if (result.length < min || result.length > max) {
    fail(422, `${label} doit comporter entre ${min} et ${max} caractères.`);
  }
  return result;
}

function socialHandle(data: Body, key: string, label: string, current: unknown) {
  if (data[key] === undefined) return String(current ?? "");
  const input = value(data, key, label, 31, 0);
  const handle = input.startsWith("@") ? input.slice(1) : input;
  if (handle && !/^[A-Za-z0-9._-]{1,30}$/.test(handle)) {
    fail(422, `${label} doit être un identifiant de 30 caractères maximum, sans espace ni lien.`);
  }
  return handle;
}

function sensitiveChoice(
  data: Body,
  key: string,
  consentKey: string,
  label: string,
  options: readonly { value: string; label: string }[],
  currentValue: unknown,
  currentConsentAt: unknown,
  now: string,
) {
  if (data[key] === undefined) {
    if (data[consentKey] !== undefined) fail(422, `${label} est requis pour modifier le consentement.`);
    return { value: currentValue === null ? null : String(currentValue ?? "") || null, consentAt: currentConsentAt === null ? null : String(currentConsentAt ?? "") || null };
  }
  const choice = value(data, key, label, 30, 0);
  if (!choice) return { value: null, consentAt: null };
  if (!options.some((option) => option.value === choice)) fail(422, `${label} est invalide.`);
  if (data[consentKey] !== true) fail(422, `Ton consentement explicite est requis pour publier ${label.toLowerCase()}.`);
  return {
    value: choice,
    consentAt: currentValue === choice && currentConsentAt ? String(currentConsentAt) : now,
  };
}

export function ageOf(birthdate: string) {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)]),
  );
  const [year, month, day] = birthdate.split("-").map(Number);
  const birthdayPassed =
    today.month > month || (today.month === month && today.day >= day);
  return today.year - year - Number(!birthdayPassed);
}

function memberView(row: Row) {
  return {
    id: row.id,
    pseudo: row.pseudo,
    city: row.city,
    ...(row.bio !== undefined ? { bio: row.bio } : {}),
    ...(row.joined_at !== undefined ? { joined_at: row.joined_at } : {}),
    age: Number(row.show_age) === 0 ? null : ageOf(String(row.birthdate)),
    photo: row.has_photo
      ? `/api/portrait?id=${encodeURIComponent(String(row.id))}`
      : null,
    ...(row.last_seen_at !== undefined
      ? {
          online:
            Number(row.hide_online ?? 0) === 0 &&
            Number(row.incognito ?? 0) === 0 &&
            typeof row.last_seen_at === "string" &&
            Date.now() - Date.parse(row.last_seen_at) < 15 * 60_000,
        }
      : {}),
    ...(row.liked !== undefined ? { liked: Boolean(row.liked) } : {}),
    ...(row.tags !== undefined ? { tags: JSON.parse(String(row.tags || "[]")) } : {}),
  };
}

async function payload(request: Request): Promise<Body> {
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    fail(403, "Cette action doit être effectuée depuis le site PulseGay.");
  }
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) {
    fail(415, "Le format des données est invalide.");
  }
  const raw = await request.text();
  if (raw.length > 20_000) fail(413, "La demande est trop volumineuse.");
  try {
    const body: unknown = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body))
      return body as Body;
  } catch {
    fail(400, "La demande est invalide.");
  }
  return fail(400, "La demande est invalide.");
}

export async function handlePulse(
  request: Request,
  db: Database,
  viewerId: string | null,
) {
  if (!viewerId)
    return json({ error: "Connecte-toi à PulseGay pour continuer." }, 401);

  const query = (sql: string, ...values: (string | number | null)[]) =>
    db.prepare(sql).bind(...values);
  const list = async (sql: string, ...values: (string | number | null)[]) =>
    (await query(sql, ...values).all()).results;
  const now = new Date().toISOString();

  const chat = async (id: string) => {
    const thread = await query(
      `
      SELECT a.id, a.status, a.applicant_id, c.owner_id, c.cancelled_at
      FROM applications a JOIN chills c ON c.id = a.chill_id
      WHERE a.id = ?2 AND (a.applicant_id = ?1 OR c.owner_id = ?1)
        AND ${noBlock("CASE WHEN a.applicant_id = ?1 THEN c.owner_id ELSE a.applicant_id END")}
    `,
      viewerId,
      id,
    ).first();
    if (!thread) fail(404, "Cette discussion n’existe pas ou vous n’y avez pas accès.");
    return thread;
  };

  const match = async (id: string) => {
    const peer = await query(
      `SELECT m.id FROM members m WHERE m.id=?2 AND m.id<>?1
       AND EXISTS (SELECT 1 FROM likes l WHERE l.author_id=?1 AND l.target_id=m.id)
       AND EXISTS (SELECT 1 FROM likes l WHERE l.author_id=m.id AND l.target_id=?1)
       AND ${noBlock("m.id")}`,
      viewerId,
      id,
    ).first();
    if (!peer) fail(404, "Cette discussion n’existe pas ou vous n’y avez pas accès.");
  };

  try {
    const account = await query(
      "SELECT m.id,m.pseudo,m.city,m.bio,m.birthdate,m.show_age,m.x_handle,m.snapchat_handle,m.instagram_handle,m.facebook_handle,m.identity,m.identity_consent_at,m.health_preference,m.health_consent_at,m.tags,m.details,m.subscription_tier,m.subscription_until,m.incognito,m.hide_online,m.role,m.joined_at,EXISTS(SELECT 1 FROM portraits p WHERE p.member_id=m.id) AS has_photo FROM members m WHERE m.id = ?",
      viewerId,
    ).first();
    const url = new URL(request.url);
    const data = request.method === "POST" ? await payload(request) : null;

    if (data?.action === "profile") {
      const pseudo = value(data, "pseudo", "Le pseudo", 32, 2);
      const city = value(data, "city", "La ville", 60);
      const bio = value(data, "bio", "La bio", 500, 0);
      const showAge =
        data.showAge === undefined
          ? Number(account?.show_age ?? 1)
          : typeof data.showAge === "boolean"
            ? Number(data.showAge)
            : fail(422, "Le choix d’afficher l’âge est invalide.");
      const xHandle = socialHandle(data, "xHandle", "Le pseudo X", account?.x_handle);
      const snapchatHandle = socialHandle(data, "snapchatHandle", "Le pseudo Snapchat", account?.snapchat_handle);
      const instagramHandle = socialHandle(data, "instagramHandle", "Le pseudo Instagram", account?.instagram_handle);
      const facebookHandle = socialHandle(data, "facebookHandle", "Le pseudo Facebook", account?.facebook_handle);
      const identity = sensitiveChoice(data, "identity", "identityConsent", "L’identité", IDENTITY_OPTIONS, account?.identity, account?.identity_consent_at, now);
      const health = sensitiveChoice(data, "healthPreference", "healthConsent", "La préférence de santé", HEALTH_OPTIONS, account?.health_preference, account?.health_consent_at, now);
      const tags = data.tags === undefined
        ? String(account?.tags ?? "[]")
        : JSON.stringify(Array.isArray(data.tags) ? data.tags.filter((t) => typeof t === "string").slice(0, 20) : []);
      const details =
        data.details === undefined
          ? parseProfileDetails(account?.details)
          : parseProfileDetails(data.details);
      const inList = (list: readonly string[]) => new Set(list);
      const genderValues = new Set(GENDER_OPTIONS.map((option) => option.value as string));
      details.gender = genderValues.has(details.gender) ? details.gender : "";
      details.genderMore = details.genderMore.filter((item) => inList(MORE_GENDER_OPTIONS).has(item));
      details.tribes = details.tribes.filter((item) => inList(TRIBES).has(item));
      details.interestedTribes = details.interestedTribes.filter((item) => inList(TRIBES).has(item));
      details.lookingFor = details.lookingFor.filter((item) => inList(LOOKING_FOR_OPTIONS).has(item));
      details.meetingPlaces = details.meetingPlaces.filter((item) => inList(MEETING_PLACES).has(item));
      details.morphology = inList(MORPHOLOGY_OPTIONS).has(details.morphology) ? details.morphology : "";
      details.position = inList(POSITION_OPTIONS).has(details.position) ? details.position : "";
      details.ethnicity = inList(ETHNICITY_OPTIONS).has(details.ethnicity) ? details.ethnicity : "";
      details.relationship = inList(RELATIONSHIP_OPTIONS).has(details.relationship) ? details.relationship : "";
      details.hivStatus = inList(HIV_STATUS_OPTIONS).has(details.hivStatus) ? details.hivStatus : "";
      details.protection = details.protection.filter((item) => inList(PROTECTION_OPTIONS).has(item));
      details.chatOrder = inList(CHAT_ORDER_OPTIONS).has(details.chatOrder) ? details.chatOrder : "";
      details.nsfw = inList(NSFW_OPTIONS).has(details.nsfw) ? details.nsfw : "Ne jamais afficher";
      details.travel = details.travel.filter((trip) => trip.city && trip.start && trip.end);
      if (details.height && !/^\d{2,3}$/.test(details.height))
        fail(422, "La taille doit être un nombre en centimètres.");
      if (details.weight && !/^\d{2,3}$/.test(details.weight))
        fail(422, "Le poids doit être un nombre en kilos.");
      if (details.lastTest && !/^\d{4}-\d{2}-\d{2}$/.test(details.lastTest))
        fail(422, "La date du dernier test est invalide.");
      const tier = String(account?.subscription_tier ?? "free");
      if (details.incognito && tier === "free" && !isAdmin(String(account?.role ?? "member")))
        fail(403, "Le mode incognito est réservé aux abonnés Essentiel.");
      const detailsJson = JSON.stringify(details);
      const birthdate =
        account && (data.birthdate === undefined || data.birthdate === "")
          ? String(account.birthdate)
          : value(data, "birthdate", "La date de naissance", 10, 10);
      const parsed = new Date(birthdate + "T00:00:00.000Z");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(birthdate) ||
        !Number.isFinite(+parsed) ||
        parsed.toISOString().slice(0, 10) !== birthdate ||
        ageOf(birthdate) < 18 ||
        ageOf(birthdate) > 120
      ) {
        fail(
          422,
          "Une date de naissance valide et un âge minimum de 18 ans sont requis.",
        );
      }
      if (!account && data.consent !== true)
        fail(422, "Ton consentement est requis.");
      if (account && birthdate !== account.birthdate)
        fail(422, "La date de naissance ne peut pas être modifiée ici.");
      const updated = await query(
        `
        INSERT INTO members (id,pseudo,birthdate,city,bio,consent_at,joined_at,show_age,x_handle,snapchat_handle,instagram_handle,facebook_handle,identity,identity_consent_at,health_preference,health_consent_at,tags,details,incognito,hide_online)
        SELECT ?1,?2,?3,?4,?5,?6,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19 WHERE NOT EXISTS
          (SELECT 1 FROM members WHERE lower(pseudo) = lower(?2) AND id <> ?1)
        ON CONFLICT(id) DO UPDATE SET pseudo=excluded.pseudo, city=excluded.city,
          bio=excluded.bio, show_age=excluded.show_age,
          x_handle=excluded.x_handle, snapchat_handle=excluded.snapchat_handle,
          instagram_handle=excluded.instagram_handle, facebook_handle=excluded.facebook_handle,
          identity=excluded.identity, identity_consent_at=excluded.identity_consent_at,
          health_preference=excluded.health_preference, health_consent_at=excluded.health_consent_at,
          tags=excluded.tags, details=excluded.details,
          incognito=excluded.incognito, hide_online=excluded.hide_online
      `,
        viewerId,
        pseudo,
        birthdate,
        city,
        bio,
        now,
        showAge,
        xHandle,
        snapchatHandle,
        instagramHandle,
        facebookHandle,
        identity.value,
        identity.consentAt,
        health.value,
        health.consentAt,
        tags,
        detailsJson,
        Number(details.incognito),
        Number(details.hideOnline),
      ).run();
      if (!updated.meta.changes) fail(409, "Ce pseudo est déjà pris.");
      return json({ ok: true });
    }
    if (!account) {
      if (data || url.search)
        fail(403, "Complète ton profil et confirme ta majorité.");
      return json({
        account: null,
        chills: [],
        applications: [],
        members: [],
        notifications: [],
      });
    }
    if (ageOf(String(account.birthdate)) < 18)
      fail(403, "PulseGay est réservé aux adultes.");
    const showReadReceipts = canViewReadReceipts(String(account.subscription_tier ?? "free"), String(account.role ?? "member"));

    if (!data && url.searchParams.has("member")) {
      const id = url.searchParams.get("member")!;
      const target = await query(
        `SELECT m.id,m.pseudo,m.city,m.bio,m.birthdate,m.show_age,m.x_handle,m.snapchat_handle,m.instagram_handle,m.facebook_handle,m.identity,m.identity_consent_at,m.health_preference,m.health_consent_at,m.tags,m.details,m.subscription_tier,m.last_seen_at,m.hide_online,m.incognito,
          EXISTS(SELECT 1 FROM portraits p WHERE p.member_id=m.id) AS has_photo
         FROM members m WHERE m.id=?2 AND m.id<>?1 AND m.consent_at IS NOT NULL
           AND ${noBlock("m.id")}`,
        viewerId,
        id,
      ).first();
      if (!target || ageOf(String(target.birthdate)) < 18)
        fail(404, "Ce membre n’existe pas ou n’est plus disponible.");
      // Record profile view
      await query(
        `INSERT INTO profile_views (viewer_id, viewed_id, viewed_at) VALUES (?, ?, ?)
         ON CONFLICT(viewer_id, viewed_id) DO UPDATE SET viewed_at = excluded.viewed_at`,
        viewerId,
        id,
        now,
      ).run();
      // Distance
      const viewerLoc = await query(
        "SELECT latitude, longitude FROM member_locations WHERE member_id = ?",
        viewerId,
      ).first<{ latitude: number; longitude: number }>();
      const targetLoc = await query(
        "SELECT latitude, longitude FROM member_locations WHERE member_id = ?",
        id,
      ).first<{ latitude: number; longitude: number }>();
      let distance: number | null = null;
      if (viewerLoc && targetLoc) {
        const lat1 = viewerLoc.latitude / 1e6;
        const lon1 = viewerLoc.longitude / 1e6;
        const lat2 = targetLoc.latitude / 1e6;
        const lon2 = targetLoc.longitude / 1e6;
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        distance = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
      }
      const targetDetails = parseProfileDetails(target.details);
      const visibility = targetDetails.visibility;
      const viewedMe = Boolean(
        await query(
          "SELECT 1 AS seen FROM profile_views WHERE viewer_id=? AND viewed_id=? LIMIT 1",
          id,
          viewerId,
        ).first(),
      );
      const hidePresence =
        Number(target.hide_online ?? 0) !== 0 || Number(target.incognito ?? 0) !== 0;
      return json({
        member: {
          ...memberView(target),
          xHandle: visibility.socials ? String(target.x_handle) : "",
          snapchatHandle: visibility.socials ? String(target.snapchat_handle) : "",
          instagramHandle: visibility.socials ? String(target.instagram_handle) : "",
          facebookHandle: visibility.socials ? String(target.facebook_handle ?? "") : "",
          identity: target.identity_consent_at ? String(target.identity ?? "") : "",
          healthPreference: target.health_consent_at ? String(target.health_preference ?? "") : "",
          distance,
          viewedMe,
          gold: String(target.subscription_tier ?? "free") === "gold",
          lastSeenAt: hidePresence ? null : String(target.last_seen_at ?? ""),
          photos: await profilePhotos(db, id),
          phrases: await savedPhrases(db, id),
          details: {
            gender: targetDetails.gender,
            genderMore: targetDetails.genderMore,
            chatOrder: targetDetails.chatOrder,
            nsfw: targetDetails.nsfw,
            showBody: targetDetails.showBody,
            body:
              visibility.body && targetDetails.showBody
                ? {
                    height: targetDetails.height,
                    weight: targetDetails.weight,
                    morphology: targetDetails.morphology,
                    position: targetDetails.position,
                    ethnicity: targetDetails.ethnicity,
                    relationship: targetDetails.relationship,
                  }
                : null,
            tribes: visibility.tribes ? targetDetails.tribes : [],
            interestedTribes: visibility.tribes ? targetDetails.interestedTribes : [],
            lookingFor: visibility.tribes ? targetDetails.lookingFor : [],
            meetingPlaces: visibility.tribes ? targetDetails.meetingPlaces : [],
            health: visibility.health
              ? {
                  hivStatus: targetDetails.hivStatus,
                  lastTest: targetDetails.lastTest,
                  protection: targetDetails.protection,
                }
              : null,
            travel: visibility.travel ? targetDetails.travel : [],
            music: visibility.socials
              ? {
                  spotify: targetDetails.spotify,
                  appleMusic: targetDetails.appleMusic,
                  soundcloud: targetDetails.soundcloud,
                }
              : null,
          },
        },
      });
    }

    if (!data && url.searchParams.has("chat")) {
      const id = url.searchParams.get("chat")!;
      await chat(id);
      const recent = await list(
        `
        SELECT id,sender_id,body,kind,metadata,created_at FROM messages WHERE application_id=?
        ORDER BY created_at DESC,id DESC LIMIT 100
      `,
        id,
      );
      const messageIds = recent.map((m) => String(m.id));
      const attachments = messageIds.length
        ? await list(
            `SELECT id, message_id, content_type FROM chat_attachments WHERE message_id IN (${messageIds.map(() => "?").join(",")})`,
            ...messageIds,
          )
        : [];
      const voiceAttachments = messageIds.length
        ? await list(
            `SELECT id, message_id, content_type FROM voice_messages WHERE message_id IN (${messageIds.map(() => "?").join(",")})`,
            ...messageIds,
          )
        : [];
      const attachmentMap = new Map<string, { id: string; url: string; content_type: string }[]>();
      for (const a of attachments) {
        const mid = String(a.message_id);
        if (!attachmentMap.has(mid)) attachmentMap.set(mid, []);
        attachmentMap.get(mid)!.push({
          id: String(a.id),
          url: `/api/chat-attachment?id=${encodeURIComponent(String(a.id))}`,
          content_type: String(a.content_type),
        });
      }
      for (const a of voiceAttachments) {
        const mid = String(a.message_id);
        if (!attachmentMap.has(mid)) attachmentMap.set(mid, []);
        attachmentMap.get(mid)!.push({
          id: String(a.id),
          url: `/api/voice-message?id=${encodeURIComponent(String(a.id))}`,
          content_type: String(a.content_type),
        });
      }
      const messages = recent.reverse().map((m) => ({
        ...m,
        attachments: attachmentMap.get(String(m.id)) ?? [],
      }));
      return json({ messages });
    }

    if (!data && url.searchParams.has("match")) {
      const id = url.searchParams.get("match")!;
      await match(id);
      // Seuls les messages reçus dans la discussion ouverte sont marqués lus.
      await query(
        "UPDATE match_messages SET read_at=?1 WHERE recipient_id=?2 AND sender_id=?3 AND read_at IS NULL",
        now,
        viewerId,
        id,
      ).run();
      const recent = await list(
        `SELECT id,sender_id,body,kind,metadata,created_at${showReadReceipts ? ",read_at" : ""} FROM match_messages
         WHERE (sender_id=?1 AND recipient_id=?2) OR (sender_id=?2 AND recipient_id=?1)
         ORDER BY created_at DESC,id DESC LIMIT 100`,
        viewerId,
        id,
      );
      const threadRow = await query(
        "SELECT sender_id,recipient_id FROM match_messages WHERE id=?1 LIMIT 1",
        id,
      ).first<{ sender_id: string; recipient_id: string }>();
      const peerId = threadRow
        ? threadRow.sender_id === viewerId ? threadRow.recipient_id : threadRow.sender_id
        : String(id);
      const peerTyping = await query(
        "SELECT typing_at FROM members WHERE id=?1",
        peerId,
      ).first<{ typing_at: string | null }>();
      const typingPeer = Boolean(
        peerId && peerTyping?.typing_at && Date.parse(peerTyping.typing_at) > Date.now() - 10_000,
      );
      const messageIds = recent.map((m) => String(m.id));
      const attachments = messageIds.length
        ? await list(
            `SELECT id, match_message_id, content_type FROM chat_attachments WHERE match_message_id IN (${messageIds.map(() => "?").join(",")})`,
            ...messageIds,
          )
        : [];
      const voiceAttachments = messageIds.length
        ? await list(
            `SELECT id, match_message_id, content_type FROM voice_messages WHERE match_message_id IN (${messageIds.map(() => "?").join(",")})`,
            ...messageIds,
          )
        : [];
      const attachmentMap = new Map<string, { id: string; url: string; content_type: string }[]>();
      for (const a of attachments) {
        const mid = String(a.match_message_id);
        if (!attachmentMap.has(mid)) attachmentMap.set(mid, []);
        attachmentMap.get(mid)!.push({
          id: String(a.id),
          url: `/api/chat-attachment?id=${encodeURIComponent(String(a.id))}`,
          content_type: String(a.content_type),
        });
      }
      for (const a of voiceAttachments) {
        const mid = String(a.match_message_id);
        if (!attachmentMap.has(mid)) attachmentMap.set(mid, []);
        attachmentMap.get(mid)!.push({
          id: String(a.id),
          url: `/api/voice-message?id=${encodeURIComponent(String(a.id))}`,
          content_type: String(a.content_type),
        });
      }
      const messages = recent.reverse().map((m) => ({
        ...m,
        attachments: attachmentMap.get(String(m.id)) ?? [],
      }));
      return json({ messages, typingPeer, phrases: await savedPhrases(db, id) });
    }

    if (!data && url.searchParams.get("match-reports") === "closed") {
      const reportable = await list(
        `SELECT msg.id,msg.created_at,sender.pseudo
         FROM match_messages msg JOIN members sender ON sender.id=msg.sender_id
         WHERE msg.recipient_id=?1 AND NOT (
           EXISTS (SELECT 1 FROM likes l WHERE l.author_id=?1 AND l.target_id=sender.id)
           AND EXISTS (SELECT 1 FROM likes l WHERE l.author_id=sender.id AND l.target_id=?1)
           AND ${noBlock("sender.id")}
         ) AND NOT EXISTS (
           SELECT 1 FROM reports r WHERE r.author_id=?1 AND r.kind='message' AND r.target_id=msg.id
         )
         ORDER BY msg.created_at DESC,msg.id DESC LIMIT 100`,
        viewerId,
      );
      return json({ reportable });
    }

    if (!data && url.searchParams.get("viewed-me") === "1") {
      const views = await list(
        `SELECT pv.viewer_id, m.pseudo, m.city, pv.viewed_at,
          EXISTS(SELECT 1 FROM portraits p WHERE p.member_id = m.id) AS has_photo
         FROM profile_views pv JOIN members m ON m.id = pv.viewer_id
         WHERE pv.viewed_id = ?1
         ORDER BY pv.viewed_at DESC LIMIT 50`,
        viewerId,
      );
      return json({ views: views.map((v) => ({
        id: v.viewer_id,
        pseudo: v.pseudo,
        city: v.city,
        photo: v.has_photo ? `/api/portrait?id=${encodeURIComponent(String(v.viewer_id))}` : null,
        viewed_at: v.viewed_at,
      })) });
    }

    if (!data && url.searchParams.has("export")) {
      const [chills, applications, messages, matchMessages, blocks, likes, reports, portrait, location] =
        await Promise.all([
          list(
            `SELECT c.*, p.address FROM chills c LEFT JOIN meeting_places p ON p.chill_id=c.id WHERE c.owner_id=?`,
            viewerId,
          ),
          list("SELECT * FROM applications WHERE applicant_id=?", viewerId),
          list("SELECT * FROM messages WHERE sender_id=?", viewerId),
          list(`SELECT id,sender_id,recipient_id,body,kind,metadata,created_at${showReadReceipts ? ",read_at" : ""} FROM match_messages WHERE sender_id=?`, viewerId),
          list("SELECT target_id FROM blocks WHERE author_id=?", viewerId),
          list("SELECT target_id FROM likes WHERE author_id=?", viewerId),
          list(
            "SELECT kind,target_id,reason,created_at FROM reports WHERE author_id=?",
            viewerId,
          ),
          query(
            "SELECT length(image) AS bytes,updated_at FROM portraits WHERE member_id=?",
            viewerId,
          ).first(),
          query(
            "SELECT mode,latitude,longitude,updated_at FROM member_locations WHERE member_id=?",
            viewerId,
          ).first(),
        ]);
      return json(
        {
          profile: { ...account, has_photo: undefined },
          portrait: portrait
            ? {
                ...portrait,
                photo: `/api/portrait?id=${encodeURIComponent(viewerId)}`,
                content_type: "image/webp",
              }
            : null,
          location: location
            ? {
                mode: location.mode,
                latitude: Number(location.latitude) / 1_000_000,
                longitude: Number(location.longitude) / 1_000_000,
                updated_at: location.updated_at,
              }
            : null,
          chills,
          applications,
          messages,
          match_messages: matchMessages,
          blocks,
          likes,
          reports,
        },
        200,
        {
          "Content-Disposition":
            'attachment; filename="mes-donnees-pulsegay.json"',
        },
      );
    }

    if (!data) {
      await query(
        "UPDATE members SET last_seen_at=?2 WHERE id=?1 AND (last_seen_at IS NULL OR last_seen_at<?3)",
        viewerId,
        now,
        new Date(Date.now() - 5 * 60_000).toISOString(),
      ).run();
      const discoveryLimit =
        account.subscription_tier === "free" ? 50 : account.subscription_tier === "plus" ? 200 : null;
      const [chills, applications, members, matches, notifications] = await Promise.all([
        list(
          `
          SELECT c.id,c.owner_id,c.title,c.description,c.category,c.city,c.district,c.starts_at,
            c.capacity,c.cancelled_at,p.pseudo AS organizer,a.id AS application_id,a.status,
            ${applicationsCount} AS taken,
            CASE WHEN c.owner_id=?1 OR (a.status='accepted' AND c.cancelled_at IS NULL)
              THEN place.address ELSE NULL END AS address
          FROM chills c JOIN members p ON p.id=c.owner_id
          LEFT JOIN applications a ON a.chill_id=c.id AND a.applicant_id=?1
          LEFT JOIN meeting_places place ON place.chill_id=c.id
          WHERE ((c.cancelled_at IS NULL AND c.starts_at>?2) OR c.owner_id=?1 OR a.id IS NOT NULL)
            AND ${noBlock("c.owner_id")}
          ORDER BY c.starts_at,c.id LIMIT 100
        `,
          viewerId,
          now,
        ),
        list(
          `
          SELECT a.id,a.chill_id,c.title,a.applicant_id,m.pseudo,a.note,a.status,a.decided_at
          FROM applications a JOIN chills c ON c.id=a.chill_id JOIN members m ON m.id=a.applicant_id
          WHERE c.owner_id=?1 AND ${noBlock("a.applicant_id")} ORDER BY a.created_at DESC LIMIT 100
        `,
          viewerId,
        ),
        list(
          `
          SELECT m.id,m.pseudo,m.bio,m.city,m.birthdate,m.show_age,m.tags,m.joined_at,m.last_seen_at,m.hide_online,m.incognito,m.details,
            EXISTS(SELECT 1 FROM portraits p WHERE p.member_id=m.id) AS has_photo,
            EXISTS(SELECT 1 FROM likes l WHERE l.author_id=?1 AND l.target_id=m.id) AS liked
          FROM members m
          WHERE m.id<>?1 AND m.incognito=0 AND ${noBlock("m.id")}
          ORDER BY CASE WHEN m.city=?2 COLLATE NOCASE THEN 0 ELSE 1 END, m.pseudo${discoveryLimit ? ` LIMIT ${discoveryLimit}` : ""}
        `,
          viewerId,
          String(account.city),
        ),
        list(
          `SELECT m.id,m.pseudo,m.city,m.birthdate,m.show_age,m.last_seen_at,m.hide_online,m.incognito,m.tags,m.details,
             EXISTS(SELECT 1 FROM portraits p WHERE p.member_id=m.id) AS has_photo,
             last.body AS last_message,last.created_at AS last_message_at
           FROM members m
           JOIN likes outgoing ON outgoing.author_id=?1 AND outgoing.target_id=m.id
           JOIN likes incoming ON incoming.author_id=m.id AND incoming.target_id=?1
           LEFT JOIN match_messages last ON last.id=(
             SELECT msg.id FROM match_messages msg
             WHERE (msg.sender_id=?1 AND msg.recipient_id=m.id)
                OR (msg.sender_id=m.id AND msg.recipient_id=?1)
             ORDER BY msg.created_at DESC,msg.id DESC LIMIT 1)
           WHERE m.id<>?1 AND ${noBlock("m.id")}
           ORDER BY last.created_at DESC,m.pseudo COLLATE NOCASE,m.id`,
          viewerId,
        ),
        list(
          `
          SELECT a.id,c.id AS chill_id,c.title,a.status,c.cancelled_at,a.decided_at
          FROM applications a JOIN chills c ON c.id=a.chill_id
          WHERE a.applicant_id=?1 AND (a.status<>'pending' OR c.cancelled_at IS NOT NULL)
            AND ${noBlock("c.owner_id")} ORDER BY COALESCE(c.cancelled_at,a.decided_at) DESC LIMIT 30
        `,
          viewerId,
        ),
      ]);

      // --- Ordre des membres en Découvrir : score de goût. ---
      const viewerDetails = parseProfileDetails(account.details);
      const viewerTags: string[] = JSON.parse(String(account.tags ?? "[]"));
      const likedBack = new Set<string>();
      if (members.length) {
        const back = await list(
          `SELECT author_id AS author FROM likes WHERE target_id=?1 AND author_id IN (${members.map((_, i) => `?${i + 2}`).join(", ")})`,
          viewerId,
          ...members.map((m) => String(m.id)),
        );
        for (const r of back) likedBack.add(String(r.author));
      }
      const ratedMembers = await Promise.all(
        members.map(async (m) => ({
          ...memberView(m),
          photos:
            (await profilePhotosByMembers(db, members.map((x) => String(x.id)))).get(String(m.id)) ??
            [],
          details: parseProfileDetails(m.details),
          score: tasteScore(viewerDetails, parseProfileDetails(m.details), {
            mutualLike: Boolean(m.liked) && likedBack.has(String(m.id)),
            tier: String(account.subscription_tier ?? "free"),
            viewerTags,
            targetTags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
          }),
        })),
      );
      ratedMembers.sort((a, b) => b.score - a.score);
      // --- Liens matchs : ordre par goût (match mutuel inclut le +30). ---
      const ratedMatches = matches
        .map((row) => ({
          id: row.id,
          pseudo: row.pseudo,
          city: row.city,
          age: Number(row.show_age) === 0 ? null : ageOf(String(row.birthdate)),
          photo: row.has_photo ? `/api/portrait?id=${encodeURIComponent(String(row.id))}` : null,
          online:
            typeof row.last_seen_at === "string" &&
            Date.now() - Date.parse(row.last_seen_at) < 15 * 60_000,
          last_message: row.last_message,
          last_message_at: row.last_message_at,
          score: tasteScore(viewerDetails, parseProfileDetails(row.details), {
            mutualLike: true,
            tier: String(account.subscription_tier ?? "free"),
            viewerTags,
            targetTags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
          }),
        }))
        .sort((a, b) => b.score - a.score);

      return json({
        account: {
          ...memberView(account),
          age: ageOf(String(account.birthdate)),
          showAge: Number(account.show_age) !== 0,
          xHandle: String(account.x_handle),
          snapchatHandle: String(account.snapchat_handle),
          instagramHandle: String(account.instagram_handle),
          facebookHandle: String(account.facebook_handle),
          identity: String(account.identity ?? ""),
          identityConsent: Boolean(account.identity_consent_at),
          healthPreference: String(account.health_preference ?? ""),
          healthConsent: Boolean(account.health_consent_at),
          tags: JSON.parse(String(account.tags ?? "[]")),
          details: parseProfileDetails(account.details),
          subscriptionTier: String(account.subscription_tier ?? "free"),
          subscriptionUntil: account.subscription_until ? String(account.subscription_until) : null,
          incognito: Number(account.incognito) !== 0,
          role: String(account.role ?? "member"),
          phrases: account ? await savedPhrases(db, String(account.id)) : [],
          photos: account ? await profilePhotos(db, String(account.id)) : [],
        },
        chills: chills.map(({ address, ...chill }) =>
          address === null ? chill : { ...chill, address },
        ),
        applications,
        members: ratedMembers,
        matches: ratedMatches,
        notifications,
      });
    }

    if (data.action === "create") {
      const title = value(data, "title", "Le titre", 90, 3);
      const description = value(data, "description", "La description", 2000, 5);
      const category = value(data, "category", "Le type", 24);
      const city = value(data, "city", "La ville", 60);
      const district = value(data, "district", "Le quartier", 70, 0);
      const dateInput = value(data, "starts_at", "La date du chill", 36);
      const start = new Date(dateInput);
      const capacity = Number(data.capacity);
      const address = value(data, "address", "Le lieu de rendez-vous", 240, 0);
      if (!categories.includes(category)) fail(422, "Ce type de chill n’est pas reconnu.");
      if (!Number.isFinite(+start) || start <= new Date(now))
        fail(422, "La date doit être dans le futur.");
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 150)
        fail(422, "Le nombre de places doit être entre 1 et 150.");
      const id = crypto.randomUUID();
      await db.batch([
        query(
          `INSERT INTO chills (id,owner_id,title,description,category,city,district,starts_at,capacity)
          VALUES (?,?,?,?,?,?,?,?,?)`,
          id,
          viewerId,
          title,
          description,
          category,
          city,
          district,
          start.toISOString(),
          capacity,
        ),
        query(
          "INSERT INTO meeting_places (chill_id,address) VALUES (?,?)",
          id,
          address,
        ),
      ]);
      return json({ id });
    }

    if (data.action === "delete") {
      if (data.confirm !== "SUPPRIMER")
        fail(422, "Tapez SUPPRIMER pour confirmer.");
      await query("DELETE FROM members WHERE id=?", viewerId).run();
      return json({ ok: true });
    }

    const id = value(data, "id", "L’identifiant", 256);
    switch (data.action) {
      case "like": {
        if (typeof data.liked !== "boolean") fail(422, "Ce choix n’est pas valide.");
        if (data.liked) {
          const result = await query(
            `INSERT INTO likes (author_id,target_id)
             SELECT ?1,m.id FROM members m WHERE m.id=?2 AND m.id<>?1 AND ${noBlock("m.id")}
             ON CONFLICT(author_id,target_id) DO NOTHING`,
            viewerId,
            id,
          ).run();
          if (
            !result.meta.changes &&
            !(await query(
              `SELECT 1 FROM likes l JOIN members m ON m.id=l.target_id
             WHERE l.author_id=?1 AND l.target_id=?2 AND ${noBlock("m.id")}`,
              viewerId,
              id,
            ).first())
          )
            fail(404, "Ce membre n’est plus disponible.");
        } else {
          await query(
            "DELETE FROM likes WHERE author_id=? AND target_id=?",
            viewerId,
            id,
          ).run();
        }
        break;
      }
      case "apply": {
        const note = value(data, "note", "Le message", 500, 2);
        const result = await query(
          `
          INSERT INTO applications (id,chill_id,applicant_id,note,created_at)
          SELECT ?3,c.id,?1,?4,?5 FROM chills c
          WHERE c.id=?2 AND c.owner_id<>?1 AND c.cancelled_at IS NULL AND c.starts_at>?5
            AND ${applicationsCount} < c.capacity AND ${noBlock("c.owner_id")}
          ON CONFLICT(chill_id,applicant_id) DO NOTHING
        `,
          viewerId,
          id,
          crypto.randomUUID(),
          note,
          now,
        ).run();
        if (!result.meta.changes)
          fail(409, "Vous avez déjà candidaté ou ce chill n’est plus disponible.");
        break;
      }
      case "decide": {
        const status = data.status;
        if (status !== "accepted" && status !== "rejected")
          fail(422, "Cette décision n’est pas valide.");
        const thread = await chat(id);
        if (thread.owner_id !== viewerId) fail(404, "Cette candidature n’existe pas.");
        const result = await query(
          `
          UPDATE applications SET status=?3,decided_at=?4 WHERE id=?2 AND status='pending'
            AND ${noBlock("applications.applicant_id")}
            AND EXISTS (SELECT 1 FROM chills c WHERE c.id=applications.chill_id
              AND c.owner_id=?1 AND c.cancelled_at IS NULL AND c.starts_at>?4
              AND (?3='rejected' OR ${applicationsCount} < c.capacity))
        `,
          viewerId,
          id,
          status,
          now,
        ).run();
        if (!result.meta.changes)
          fail(
            409,
            "Le chill est complet, terminé ou cette candidature a déjà été traitée.",
          );
        break;
      }
      case "cancel": {
        const result = await query(
          "UPDATE chills SET cancelled_at=? WHERE id=? AND owner_id=? AND cancelled_at IS NULL",
          now,
          id,
          viewerId,
        ).run();
        if (!result.meta.changes)
          fail(404, "Ce chill n’existe pas ou a été annulé.");
        break;
      }
      case "send": {
        const kind = typeof data.kind === "string" ? data.kind : "text";
        if (!["text", "position", "gif"].includes(kind)) fail(422, "Ce type de message n’est pas reconnu.");
        let body = kind === "text" ? value(data, "body", "Le message", 2000) : "";
        let metadata = kind === "position" ? JSON.stringify(data.metadata ?? {}) : null;
        if (kind === "gif") {
          const fromMeta =
            data.metadata && typeof data.metadata === "object" && typeof (data.metadata as Record<string, unknown>).url === "string"
              ? String((data.metadata as Record<string, unknown>).url).trim()
              : "";
          const fromUrl = typeof data.url === "string" ? data.url.trim() : "";
          const fromBody = typeof data.body === "string" ? data.body.trim() : "";
          const url = fromMeta || fromUrl || (isUrl(fromBody) ? fromBody : "");
          if (!url || !isUrl(url)) fail(422, "L’URL du GIF est invalide.");
          const metadataStyle = Boolean(fromMeta || fromUrl) || !isUrl(fromBody);
          if (metadataStyle) {
            body = "";
            metadata = JSON.stringify({
              url,
              ...(typeof data.metadata === "object" && data.metadata ? (data.metadata as Record<string, unknown>) : {}),
            });
          } else {
            body = url;
            metadata = null;
          }
        }
        const thread = await chat(id);
        if (thread.cancelled_at || thread.status === "rejected")
          fail(409, "Cette discussion est fermée.");
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        const tier = String(account?.subscription_tier ?? "free");
        if (!isAdminRole && tier === "free" && !(kind === "text" && (body.startsWith("📷 Photo") || await firstFreeMessage(query, "messages", "application_id", id, viewerId))))
          fail(403, "Le compte gratuit peut envoyer un seul message. L’abonnement Essentiel ou Libre débloque la suite.");
        if (!isAdminRole && tier === "plus" && await paidMessagesUsed(query, "messages", "application_id", id, viewerId, account?.subscription_until))
          fail(403, "Le chat texte nécessite l’abonnement Libre. Activez un abonnement pour écrire davantage.");
        const messageId = crypto.randomUUID();
        const result = await query(
          `
          INSERT INTO messages (id,application_id,sender_id,body,kind,metadata,created_at)
          SELECT ?3,a.id,?1,?4,?6,?7,?5 FROM applications a JOIN chills c ON c.id=a.chill_id
          WHERE a.id=?2 AND c.cancelled_at IS NULL AND a.status<>'rejected'
            AND (a.applicant_id=?1 OR c.owner_id=?1)
            AND ${noBlock("CASE WHEN a.applicant_id = ?1 THEN c.owner_id ELSE a.applicant_id END")}
        `,
          viewerId,
          id,
          messageId,
          body,
          now,
          kind,
          metadata,
        ).run();
        if (!result.meta.changes) fail(409, "Cette discussion est fermée.");
        return json({ ok: true, messageId });
      }
      case "send-match": {
        const kind = typeof data.kind === "string" ? data.kind : "text";
        if (!["text", "position", "gif"].includes(kind)) fail(422, "Ce type de message n’est pas reconnu.");
        let body = kind === "text" ? value(data, "body", "Le message", 2000) : "";
        let metadata = kind === "position" ? JSON.stringify(data.metadata ?? {}) : null;
        if (kind === "gif") {
          const fromMeta =
            data.metadata && typeof data.metadata === "object" && typeof (data.metadata as Record<string, unknown>).url === "string"
              ? String((data.metadata as Record<string, unknown>).url).trim()
              : "";
          const fromUrl = typeof data.url === "string" ? data.url.trim() : "";
          const fromBody = typeof data.body === "string" ? data.body.trim() : "";
          const url = fromMeta || fromUrl || (isUrl(fromBody) ? fromBody : "");
          if (!url || !isUrl(url)) fail(422, "L’URL du GIF est invalide.");
          const metadataStyle = Boolean(fromMeta || fromUrl) || !isUrl(fromBody);
          if (metadataStyle) {
            body = "";
            metadata = JSON.stringify({
              url,
              ...(typeof data.metadata === "object" && data.metadata ? (data.metadata as Record<string, unknown>) : {}),
            });
          } else {
            body = url;
            metadata = null;
          }
        }
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        const tier = String(account?.subscription_tier ?? "free");
        const freePhoto = kind === "text" && (body.startsWith("📷 Photo") || await firstFreeMessage(query, "match_messages", "recipient_id", id, viewerId));
        const matchMessageId = crypto.randomUUID();
        const result = await query(
          `INSERT INTO match_messages (id,sender_id,recipient_id,body,kind,metadata,created_at)
           SELECT ?3,?1,m.id,?4,?6,?7,?5 FROM members m
           WHERE m.id=?2 AND m.id<>?1
             AND EXISTS (SELECT 1 FROM likes l WHERE l.author_id=?1 AND l.target_id=m.id)
             AND EXISTS (SELECT 1 FROM likes l WHERE l.author_id=m.id AND l.target_id=?1)
             AND ${noBlock("m.id")}`,
          viewerId,
          id,
          matchMessageId,
          body,
          now,
          kind,
          metadata,
        ).run();
        if (!result.meta.changes) fail(404, "Cette discussion n’existe pas ou vous n’y avez pas accès.");
        if (!isAdminRole && tier === "plus" && await paidMessagesUsed(query, "match_messages", "recipient_id", id, viewerId, account?.subscription_until)) {
          await query("DELETE FROM match_messages WHERE id=?1", matchMessageId).run();
          fail(403, "Le chat texte nécessite l’abonnement Libre. Activez un abonnement pour écrire davantage.");
        }
        if (!isAdminRole && tier === "free" && !freePhoto) {
          await query("DELETE FROM match_messages WHERE id=?1", matchMessageId).run();
          fail(403, "Le compte gratuit peut envoyer un seul message. L’abonnement Essentiel ou Libre débloque la suite.");
        }
        return json({ ok: true, messageId: matchMessageId });
      }
      case "typing": {
        const matchId = value(data, "id", "La discussion", 100, 1);
        const isTyping = Boolean(data.typing);
        await match(matchId);
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        if (!isAdminRole && String(account?.subscription_tier ?? "free") !== "gold")
          fail(403, "L’indicateur de frappe nécessite l’abonnement Sans Limite.");
        await query(
          "UPDATE members SET typing_at=?2 WHERE id=?1",
          viewerId,
          isTyping ? now : null,
        ).run();
        return json({ ok: true });
      }
      case "unsend": {
        const matchId = value(data, "id", "La discussion", 100, 1);
        const messageId = value(data, "messageId", "Le message", 100, 1);
        await match(matchId);
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        const tier = String(account?.subscription_tier ?? "free");
        if (!isAdminRole && tier !== "gold")
          fail(403, "L’annulation d’un envoi nécessite l’abonnement Sans Limite.");
        const cutoff = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
        const result = await query(
          "DELETE FROM match_messages WHERE id=?1 AND sender_id=?2 AND created_at>=?3",
          messageId,
          viewerId,
          cutoff,
        ).run();
        if (!result.meta.changes) fail(404, "Impossible de retirer ce message.");
        return json({ ok: true });
      }
      case "translate": {
        const matchId = value(data, "id", "La discussion", 100, 1);
        await match(matchId);
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        const tier = String(account?.subscription_tier ?? "free");
        if (!isAdminRole && tier !== "gold")
          fail(403, "La traduction nécessite l’abonnement Sans Limite.");
        const text = value(data, "text", "Le message", 2000, 1);
        const translation = await callGemini(
          `Traduis le texte suivant en français, réponds uniquement avec la traduction, sans explication ni ponctuation d’en-tête :\n${text}`,
        );
        return json({ translation });
      }
      case "save-phrase": {
        const isAdminRole = isAdmin(String(account?.role ?? "member"));
        const tier = String(account?.subscription_tier ?? "free");
        if (!isAdminRole && tier === "free")
          fail(403, "Les phrases personnelles nécessitent l’abonnement Essentiel ou Libre.");
        const phrase = value(data, "phrase", "La phrase", 100, 3);
        const result = await query(
          "INSERT INTO member_phrases (id, member_id, phrase, created_at) SELECT ?1,?2,?3,?4 WHERE NOT EXISTS (SELECT 1 FROM member_phrases WHERE member_id=?2 AND phrase=?3)",
          crypto.randomUUID(),
          viewerId,
          phrase,
          now,
        ).run();
        if (!result.meta.changes) fail(409, "Cette phrase est déjà enregistrée.");
        return json({ ok: true, phrases: await savedPhrases(db, viewerId) });
      }
      case "block": {
        const target = await query("SELECT email FROM members WHERE id=? AND id<>?", id, viewerId).first<{ email: string | null }>();
        if (!target) fail(404, "Ce membre n’est plus disponible.");
        const email = String(target.email ?? "").trim().toLowerCase();
        const result = await query(
          `
          INSERT INTO blocks (author_id,target_id) VALUES (?1,?2)
          ON CONFLICT(author_id,target_id) DO NOTHING
        `,
          viewerId,
          id,
        ).run();
        if (!result.meta.changes && !email) {
          const already = await query(
            "SELECT 1 FROM blocks WHERE author_id=? AND target_id=?",
            viewerId,
            id,
          ).first();
          if (!already) fail(409, "Ce membre n’est plus disponible ou est déjà bloqué.");
        }
        if (email) {
          await query(
            `INSERT INTO blocks (author_id,target_id)
             SELECT ?1,m.id FROM members m
             WHERE lower(m.email)=?2 AND m.id<>?1 AND m.id<>?3
             ON CONFLICT(author_id,target_id) DO NOTHING`,
            viewerId,
            email,
            id,
          ).run();
        }
        break;
      }
      case "report": {
        const kind = data.kind;
        const reason = value(data, "reason", "Le motif", 500, 3);
        if (kind === "message") {
          const message = await query(
            "SELECT application_id FROM messages WHERE id=?",
            id,
          ).first();
          if (message) {
            await chat(String(message.application_id));
          } else {
            const matchMessage = await query(
              "SELECT id FROM match_messages WHERE id=?2 AND recipient_id=?1",
              viewerId,
              id,
            ).first();
            if (!matchMessage) fail(404, "Ce message n’existe pas.");
          }
        } else if (kind === "member") {
          if (!(await query("SELECT id FROM members WHERE id=?", id).first()))
            fail(404, "Ce membre n’existe pas ou n’est plus disponible.");
        } else if (kind === "chill") {
          if (
            !(await query(
              `SELECT c.id FROM chills c WHERE c.id=?2 AND ${noBlock("c.owner_id")}`,
              viewerId,
              id,
            ).first())
          )
            fail(404, "Chill introuvable.");
        } else {
          fail(422, "Type de signalement inconnu.");
        }
        const result = await query(
          `
          INSERT INTO reports (id,author_id,kind,target_id,reason,created_at) VALUES (?,?,?,?,?,?)
          ON CONFLICT(author_id,kind,target_id) DO NOTHING
        `,
          crypto.randomUUID(),
          viewerId,
          kind,
          id,
          reason,
          now,
        ).run();
        if (!result.meta.changes)
          fail(409, "Ton signalement a déjà été enregistré.");
        break;
      }
      default:
        fail(400, "Action inconnue.");
    }
    return json({ ok: true });
  } catch (error) {
    console.error("handlePulse error:", error instanceof Error ? error.stack : error);
    if (error instanceof HttpError)
      return json({ error: error.message }, error.status);
    console.error(
      "PulseGay: échec de la requête D1",
      error instanceof Error ? error.name : "Unknown",
    );
    return json({ error: "Cette action est momentanément indisponible. Réessayez." }, 500);
  }
}
