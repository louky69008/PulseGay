import {
  blob,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const members = sqliteTable(
  "members",
  {
    id: text().primaryKey(),
    email: text().unique(),
    password_hash: text(),
    session_version: integer().notNull().default(0),
    email_verified_at: text(),
    pseudo: text().notNull(),
    birthdate: text().notNull(),
    city: text().notNull(),
    bio: text().notNull(),
    show_age: integer().notNull().default(1),
    x_handle: text().notNull().default(""),
    snapchat_handle: text().notNull().default(""),
    instagram_handle: text().notNull().default(""),
    facebook_handle: text().notNull().default(""),
    identity: text(),
    identity_consent_at: text(),
    health_preference: text(),
    health_consent_at: text(),
    tags: text().notNull().default("[]"),
    details: text().notNull().default("{}"),
    subscription_tier: text().notNull().default("free"),
    subscription_until: text(),
    stripe_customer_id: text(),
    /** Fenêtre quota découverte gratuit (style Pompeurs), ISO. */
    discovery_quota_started_at: text(),
    discovery_quota_used: integer().notNull().default(0),
    incognito: integer().notNull().default(0),
    hide_online: integer().notNull().default(0),
    role: text({ enum: ["member", "moderator", "admin"] }).notNull().default("member"),
    consent_at: text().notNull(),
    joined_at: text(),
    last_seen_at: text(),
    typing_at: text(),
    suspended_at: text(),
  },
  (t) => [
    uniqueIndex("member_pseudo").on(sql`lower(${t.pseudo})`),
    check("member_show_age", sql`${t.show_age} IN (0,1)`),
  ],
);

export const memberRooms = sqliteTable(
  "member_rooms",
  {
    member_id: text().notNull().references(() => members.id, { onDelete: "cascade" }),
    room: text().notNull(),
    consent_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.member_id, t.room] }),
    index("member_rooms_room").on(t.room, t.member_id),
    check("member_room_choice", sql`${t.room} IN ('trans-trav','pompeurs')`),
  ],
);

export const advertisements = sqliteTable(
  "advertisements",
  {
    id: text().primaryKey(),
    advertiser: text().notNull(),
    title: text().notNull(),
    description: text().notNull(),
    destination: text().notNull(),
    image: blob({ mode: "buffer" }),
    active: integer().notNull().default(0),
    starts_at: text(),
    ends_at: text(),
    created_at: text().notNull(),
    updated_at: text().notNull(),
  },
  (t) => [check("advertisement_active", sql`${t.active} IN (0,1)`)],
);

export const emailVerifications = sqliteTable(
  "email_verifications",
  {
    id: text().primaryKey(),
    member_id: text().notNull().references(() => members.id, { onDelete: "cascade" }),
    email: text().notNull(),
    token_hash: text().notNull(),
    expires_at: text().notNull(),
    used_at: text(),
    created_at: text().notNull(),
  },
  (t) => [
    index("email_verifications_member").on(t.member_id, t.created_at),
    uniqueIndex("email_verifications_token").on(t.token_hash),
  ],
);

export const passwordResets = sqliteTable(
  "password_resets",
  {
    id: text().primaryKey(),
    member_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    token_hash: text().notNull(),
    expires_at: text().notNull(),
    used_at: text(),
    created_at: text().notNull(),
  },
  (t) => [
    index("password_resets_member").on(t.member_id, t.created_at),
    uniqueIndex("password_resets_token").on(t.token_hash),
  ],
);

export const chills = sqliteTable(
  "chills",
  {
    id: text().primaryKey(),
    owner_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    title: text().notNull(),
    description: text().notNull(),
    category: text().notNull(),
    listing_kind: text().notNull().default("host"),
    city: text().notNull(),
    district: text().notNull(),
    starts_at: text().notNull(),
    capacity: integer().notNull(),
    cancelled_at: text(),
  },
  (t) => [
    index("chills_start").on(t.starts_at),
    index("chills_owner").on(t.owner_id),
    check("chill_capacity", sql`${t.capacity} BETWEEN 1 AND 150`),
  ],
);

export const meetingPlaces = sqliteTable("meeting_places", {
  chill_id: text()
    .primaryKey()
    .references(() => chills.id, { onDelete: "cascade" }),
  address: text().notNull(),
});

export const applications = sqliteTable(
  "applications",
  {
    id: text().primaryKey(),
    chill_id: text()
      .notNull()
      .references(() => chills.id, { onDelete: "cascade" }),
    applicant_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    note: text().notNull(),
    status: text({ enum: ["pending", "accepted", "rejected"] })
      .notNull()
      .default("pending"),
    created_at: text().notNull(),
    decided_at: text(),
  },
  (t) => [
    uniqueIndex("application_per_chill").on(t.chill_id, t.applicant_id),
    index("application_candidate").on(t.applicant_id),
    check(
      "application_status",
      sql`${t.status} IN ('pending','accepted','rejected')`,
    ),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text().primaryKey(),
    application_id: text()
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    sender_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    body: text().notNull(),
    kind: text().notNull().default("text"),
    metadata: text(),
    created_at: text().notNull(),
  },
  (t) => [index("chat_chronological").on(t.application_id, t.created_at)],
);

export const matchMessages = sqliteTable(
  "match_messages",
  {
    id: text().primaryKey(),
    sender_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    recipient_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    body: text().notNull(),
    kind: text().notNull().default("text"),
    metadata: text(),
    read_at: text(),
    created_at: text().notNull(),
  },
  (t) => [
    index("match_messages_sender").on(t.sender_id, t.recipient_id, t.created_at),
    index("match_messages_recipient").on(t.recipient_id, t.sender_id, t.created_at),
  ],
);

export const blocks = sqliteTable(
  "blocks",
  {
    author_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    target_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.author_id, t.target_id] }),
    index("blocks_target").on(t.target_id),
  ],
);

/** Blocage durable par hash d’e-mail — survit à la suppression / recréation du compte cible. */
export const emailBlocks = sqliteTable(
  "email_blocks",
  {
    author_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    email_hash: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.author_id, t.email_hash] }),
    index("email_blocks_hash").on(t.email_hash),
  ],
);

export const authAttempts = sqliteTable(
  "auth_attempts",
  {
    id: text().primaryKey(),
    attempt_key: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [index("auth_attempts_key_created").on(t.attempt_key, t.created_at)],
);

export const likes = sqliteTable(
  "likes",
  {
    author_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    target_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.author_id, t.target_id] }),
    index("likes_target").on(t.target_id),
  ],
);

export const portraits = sqliteTable("portraits", {
  member_id: text()
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  image: blob({ mode: "buffer" }).notNull(),
  updated_at: text().notNull(),
});

export const memberPhrases = sqliteTable(
  "member_phrases",
  {
    id: text().primaryKey(),
    member_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    phrase: text().notNull(),
    created_at: text().notNull(),
  },
  (t) => [index("member_phrases_member").on(t.member_id, t.created_at)],
);

export const memberPhotos = sqliteTable(
  "member_photos",
  {
    id: text().primaryKey(),
    member_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    image: blob({ mode: "buffer" }).notNull(),
    content_type: text().notNull().default("image/webp"),
    is_video: integer().notNull().default(0),
    order_idx: integer().notNull().default(0),
    created_at: text().notNull(),
  },
  (t) => [
    index("member_photos_member").on(t.member_id, t.order_idx, t.created_at),
  ],
);

export const memberLocations = sqliteTable(
  "member_locations",
  {
    member_id: text()
      .primaryKey()
      .references(() => members.id, { onDelete: "cascade" }),
    mode: text({ enum: ["approximate", "exact"] }).notNull(),
    latitude: integer({ mode: "number" }).notNull(),
    longitude: integer({ mode: "number" }).notNull(),
    updated_at: text().notNull(),
  },
  (t) => [
    check("member_location_mode", sql`${t.mode} IN ('approximate','exact')`),
    check("member_location_latitude", sql`${t.latitude} BETWEEN -85000000 AND 85000000`),
    check("member_location_longitude", sql`${t.longitude} BETWEEN -180000000 AND 180000000`),
  ],
);

export const reports = sqliteTable(
  "reports",
  {
    id: text().primaryKey(),
    author_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    kind: text({ enum: ["member", "message", "chill"] }).notNull(),
    target_id: text().notNull(),
    reason: text().notNull(),
    created_at: text().notNull(),
    resolved_at: text(),
  },
  (t) => [
    uniqueIndex("one_report_per_target").on(t.author_id, t.kind, t.target_id),
  ],
);

export const supportTickets = sqliteTable(
  "support_tickets",
  {
    id: text().primaryKey(),
    author_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    subject: text().notNull(),
    body: text().notNull(),
    status: text({ enum: ["open", "in_progress", "resolved", "closed"] })
      .notNull()
      .default("open"),
    admin_note: text(),
    created_at: text().notNull(),
    updated_at: text().notNull(),
    resolved_at: text(),
  },
  (t) => [
    index("support_tickets_status").on(t.status, t.created_at),
    index("support_tickets_author").on(t.author_id, t.created_at),
    check(
      "support_ticket_status",
      sql`${t.status} IN ('open','in_progress','resolved','closed')`,
    ),
  ],
);


export const appSettings = sqliteTable(
  "app_settings",
  {
    key: text().primaryKey(),
    value: text().notNull(),
    approved: integer().notNull().default(0),
    updated_at: text().notNull(),
    updated_by: text().references(() => members.id, { onDelete: "set null" }),
  },
  (t) => [
    check("app_setting_approved", sql`${t.approved} IN (0,1)`),
  ],
);


export const chatAttachments = sqliteTable(
  "chat_attachments",
  {
    id: text().primaryKey(),
    message_id: text().references(() => messages.id, { onDelete: "cascade" }),
    match_message_id: text().references(() => matchMessages.id, { onDelete: "cascade" }),
    sender_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    image: blob({ mode: "buffer" }).notNull(),
    content_type: text().notNull().default("image/webp"),
    created_at: text().notNull(),
    expires_at: text(),
  },
  (t) => [
    index("chat_attachments_message").on(t.message_id),
    index("chat_attachments_match").on(t.match_message_id),
  ],
);


export const privateAlbums = sqliteTable(
  "private_albums",
  {
    id: text().primaryKey(),
    owner_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    granted_to: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    created_at: text().notNull(),
  },
  (t) => [
    uniqueIndex("album_per_pair").on(t.owner_id, t.granted_to),
  ],
);

export const albumPhotos = sqliteTable(
  "album_photos",
  {
    id: text().primaryKey(),
    album_id: text()
      .notNull()
      .references(() => privateAlbums.id, { onDelete: "cascade" }),
    image: blob({ mode: "buffer" }).notNull(),
    content_type: text().notNull().default("image/webp"),
    created_at: text().notNull(),
  },
  (t) => [
    index("album_photos_album").on(t.album_id),
  ],
);


export const profileViews = sqliteTable(
  "profile_views",
  {
    viewer_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    viewed_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    viewed_at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.viewer_id, t.viewed_id] }),
    index("profile_views_viewed").on(t.viewed_id, t.viewed_at),
  ],
);

export const voiceMessages = sqliteTable(
  "voice_messages",
  {
    id: text().primaryKey(),
    message_id: text().references(() => messages.id, { onDelete: "cascade" }),
    match_message_id: text().references(() => matchMessages.id, { onDelete: "cascade" }),
    sender_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    audio: blob({ mode: "buffer" }).notNull(),
    content_type: text().notNull().default("audio/webm"),
    created_at: text().notNull(),
  },
  (t) => [
    index("voice_messages_message").on(t.message_id),
    index("voice_messages_match").on(t.match_message_id),
  ],
);

export const stripeCheckouts = sqliteTable(
  "stripe_checkouts",
  {
    session_id: text().primaryKey(),
    member_id: text()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    offer_id: text().notNull(),
    tier: text().notNull(),
    amount_cents: integer().notNull(),
    currency: text().notNull().default("eur"),
    status: text().notNull().default("open"),
    created_at: text().notNull(),
    completed_at: text(),
  },
  (t) => [index("stripe_checkouts_member").on(t.member_id, t.created_at)],
);
