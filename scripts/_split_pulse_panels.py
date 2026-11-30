#!/usr/bin/env python3
"""Extract large JSX panels from pulse.tsx into sibling modules. Behavior unchanged."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
pulse_path = root / "app" / "pulse.tsx"
text = pulse_path.read_text(encoding="utf-8")
lines = text.splitlines(keepends=True)


def block(start: int, end: int) -> str:
    """1-indexed inclusive lines, strip outer `{cond && (` / `)}` wrapper lines."""
    body = lines[start:end]  # already 0-indexed slice of inner content
    return "".join(body)


# Line numbers from markers (1-indexed):
# discover 1164-1306, requests 1315-1488, messages 1489-1560,
# likes 1603-1634, profile 1635-2280,
# chat 2384-2673, apply 2336-2383, report 2674-2722, profileDialog 2723-2884

discover_inner = block(1164, 1306)  # includes `{tab === "discover" && (` ... `)}`
# We'll replace whole conditional with component call.

panels = {
    "pulse-discover-panel.tsx": {
        "start": 1164,
        "end": 1306,
        "component": "DiscoverPanel",
        "call": '<DiscoverPanel\n              shown={shown}\n              query={query}\n              setQuery={setQuery}\n              category={category}\n              setCategory={setCategory}\n              listingFilter={listingFilter}\n              setListingFilter={setListingFilter}\n              data={data}\n              busy={busy}\n              dateLabel={dateLabel}\n              selectRoom={selectRoom}\n              setCreate={setCreate}\n              setTab={setTab}\n              setApplyId={setApplyId}\n              setReportTarget={setReportTarget}\n              act={act}\n              openChat={openChat}\n            />',
        "imports": '''"use client";

import type { Dispatch, SetStateAction } from "react";
import { AFTER_LISTING_KINDS, type ProfileRoom } from "../lib/rooms";
import { RoomNavigation } from "./components/room-navigation";
import type { Chill, Data, Tab } from "./pulse-types";
import { categories, categoryLabel } from "./pulse-ui";

type CreateState = {
  title: string;
  description: string;
  category: string;
  listing_kind: string;
  city: string;
  district: string;
  starts_at: string;
  capacity: string;
  address: string;
};

export function DiscoverPanel({
  shown,
  query,
  setQuery,
  category,
  setCategory,
  listingFilter,
  setListingFilter,
  data,
  busy,
  dateLabel,
  selectRoom,
  setCreate,
  setTab,
  setApplyId,
  setReportTarget,
  act,
  openChat,
}: {
  shown: Chill[];
  query: string;
  setQuery: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  listingFilter: "all" | "host" | "looking";
  setListingFilter: (v: "all" | "host" | "looking") => void;
  data: Data;
  busy: boolean;
  dateLabel: (v: string) => string;
  selectRoom: (room: ProfileRoom | "after") => void;
  setCreate: Dispatch<SetStateAction<CreateState>>;
  setTab: (tab: Tab) => void;
  setApplyId: (id: string | null) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
  act: (payload: Record<string, unknown>, success: string) => Promise<boolean | void>;
  openChat: (id: string) => void;
}) {
  return (
''',
        "wrap_from_inner": True,
    },
}

# Simpler approach: extract raw JSX for each panel as return of component,
# stripping the outer `{tab === "X" && (` and trailing `)}`

def extract_conditional(start_1: int, end_1: int) -> str:
    """Extract inner JSX of `{cond && ( ... )}` spanning start..end inclusive."""
    chunk = lines[start_1 - 1 : end_1]
    # first line like `            {tab === "discover" && (`
    # last line like `            )}`
    inner = chunk[1:-1]
    return "".join(inner)


discover_jsx = extract_conditional(1164, 1306)
requests_jsx = extract_conditional(1315, 1488)
messages_jsx = extract_conditional(1489, 1560)
likes_jsx = extract_conditional(1603, 1634)
profile_jsx = extract_conditional(1635, 2280)
chat_jsx = extract_conditional(2384, 2673)
apply_jsx = extract_conditional(2336, 2383)
report_jsx = extract_conditional(2674, 2722)
# profile dialog starts with `{selectedProfile && (` and ends `)}` — same pattern
profile_dialog_jsx = extract_conditional(2723, 2884)
notifications_jsx = extract_conditional(2283, 2311)

(root / "app" / "pulse-discover-panel.tsx").write_text(
    '''"use client";

import type { Dispatch, SetStateAction } from "react";
import { AFTER_LISTING_KINDS, type ProfileRoom } from "../lib/rooms";
import { RoomNavigation } from "./components/room-navigation";
import type { Chill, Data, Tab } from "./pulse-types";
import { categories, categoryLabel } from "./pulse-ui";

type CreateState = {
  title: string;
  description: string;
  category: string;
  listing_kind: string;
  city: string;
  district: string;
  starts_at: string;
  capacity: string;
  address: string;
};

export function DiscoverPanel(props: {
  shown: Chill[];
  query: string;
  setQuery: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  listingFilter: "all" | "host" | "looking";
  setListingFilter: (v: "all" | "host" | "looking") => void;
  data: Data;
  busy: boolean;
  dateLabel: (v: string) => string;
  selectRoom: (room: ProfileRoom | "after") => void;
  setCreate: Dispatch<SetStateAction<CreateState>>;
  setTab: (tab: Tab) => void;
  setApplyId: (id: string | null) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
  act: (payload: Record<string, unknown>, success: string) => Promise<boolean | void>;
  openChat: (id: string) => void;
}) {
  const {
    shown, query, setQuery, category, setCategory, listingFilter, setListingFilter,
    data, busy, dateLabel, selectRoom, setCreate, setTab, setApplyId, setReportTarget, act, openChat,
  } = props;
  return (
'''
    + discover_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

(root / "app" / "pulse-requests-panel.tsx").write_text(
    '''"use client";

import type { Application, Chill, Data } from "./pulse-types";

export function RequestsPanel(props: {
  own: Chill[];
  received: Application[];
  sent: Chill[];
  ownById: Map<string, Chill>;
  dataUpdatedAt: number;
  busy: boolean;
  dateLabel: (v: string) => string;
  act: (payload: Record<string, unknown>, success: string) => Promise<boolean | void>;
  openChat: (id: string) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
}) {
  const { own, received, sent, ownById, dataUpdatedAt, busy, dateLabel, act, openChat, setReportTarget } = props;
  return (
'''
    + requests_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

(root / "app" / "pulse-messages-panel.tsx").write_text(
    '''"use client";

import type { ClosedMatchMessage, Data, Match } from "./pulse-types";
import { MemberAvatar } from "./pulse-ui";

export function MessagesPanel(props: {
  data: Data;
  threads: { id: string; person: string; title: string; cancelled: boolean }[];
  closedReports: ClosedMatchMessage[] | null;
  loadingClosedReports: boolean;
  dateLabel: (v: string) => string;
  openMatch: (id: string) => void;
  openChat: (id: string) => void;
  loadClosedReports: () => Promise<void>;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
}) {
  const {
    data, threads, closedReports, loadingClosedReports, dateLabel,
    openMatch, openChat, loadClosedReports, setReportTarget,
  } = props;
  return (
'''
    + messages_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

(root / "app" / "pulse-likes-panel.tsx").write_text(
    '''"use client";

import type { Match, Member } from "./pulse-types";
import { MemberAvatar } from "./pulse-ui";

export function LikesPanel(props: {
  likesView: "matches" | "outbound";
  setLikesView: (v: "matches" | "outbound") => void;
  matches: Match[];
  outboundLikes: Member[];
  busy: boolean;
  openMatch: (id: string) => void;
  act: (payload: Record<string, unknown>, success: string) => Promise<boolean | void>;
}) {
  const { likesView, setLikesView, matches, outboundLikes, busy, openMatch, act } = props;
  const data = { matches };
  return (
'''
    + likes_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

# Profile panel — many deps; import options inside the panel file
(root / "app" / "pulse-profile-panel.tsx").write_text(
    '''"use client";

import type { FormEvent, RefObject } from "react";
import {
  CHAT_ORDER_OPTIONS,
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  HEALTH_OPTIONS,
  HIV_STATUS_OPTIONS,
  IDENTITY_OPTIONS,
  LOOKING_FOR_OPTIONS,
  MEETING_PLACES,
  MORE_GENDER_OPTIONS,
  MORPHOLOGY_OPTIONS,
  NSFW_OPTIONS,
  POSITION_OPTIONS,
  PROTECTION_OPTIONS,
  RELATIONSHIP_OPTIONS,
  TRIBES,
  type ProfileDetails,
} from "../lib/profile-options";
import type { SubscriptionRights } from "../lib/subscriptions";
import type { Account, ProfileDraft, ProfileView } from "./pulse-types";
import { CheckGrid, PROFILE_TAGS } from "./pulse-ui";

export function ProfilePanel(props: {
  account: Account;
  accountEmail: string;
  profile: ProfileDraft;
  setProfile: (p: ProfileDraft | ((prev: ProfileDraft) => ProfileDraft)) => void;
  setDetail: <K extends keyof ProfileDetails>(key: K, value: ProfileDetails[K]) => void;
  rights: SubscriptionRights;
  profileViews: ProfileView[];
  profileGallery: { id: string; url: string; is_video?: boolean }[];
  busy: boolean;
  preview: boolean;
  dateLabel: (v: string) => string;
  subscriptionPlan: { name: string; price: string };
  subscriptionActive: boolean;
  tagQuery: string;
  setTagQuery: (v: string) => void;
  tribeQuery: string;
  setTribeQuery: (v: string) => void;
  profileFormRef: RefObject<HTMLFormElement | null>;
  onProfile: (event: FormEvent) => void | Promise<void>;
  onPortrait: (file: File) => Promise<void>;
  removePortrait: () => Promise<void>;
  onProfilePhotos: (files: FileList) => Promise<void>;
  onProfilePhotoDelete: (id: string) => Promise<void>;
  onDelete: () => Promise<void>;
  addTravel: () => void;
  removeTravel: (index: number) => void;
  setTravel: (index: number, key: string, value: string) => void;
}) {
  const {
    account: _account,
    data,
  } = { account: props.account, data: { account: props.account } };
  const {
    accountEmail, profile, setProfile, setDetail, rights, profileViews, profileGallery,
    busy, preview, dateLabel, subscriptionPlan, subscriptionActive, tagQuery, setTagQuery,
    tribeQuery, setTribeQuery, profileFormRef, onProfile, onPortrait, removePortrait,
    onProfilePhotos, onProfilePhotoDelete, onDelete, addTravel, removeTravel, setTravel,
  } = props;
  void _account;
  void tribeQuery;
  void setTribeQuery;
  void addTravel;
  void removeTravel;
  void setTravel;
  return (
'''
    + profile_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

(root / "app" / "pulse-chat-modal.tsx").write_text(
    '''"use client";

import type { FormEvent } from "react";
import type { SubscriptionRights } from "../lib/subscriptions";
import type { Account, Chill, Match, Message } from "./pulse-types";
import { MemberAvatar, gifUrl, predefinedPhrases } from "./pulse-ui";

export function ChatModal(props: {
  selectedMatch: string | null;
  activeMatch: Match | undefined;
  selected: Chill | undefined;
  selectedStatus: string | undefined | null;
  canChat: boolean;
  canWriteText: boolean;
  chatCanSendText: boolean | null;
  isFreeTier: boolean;
  isGoldTier: boolean;
  showReadReceipts: boolean;
  rights: SubscriptionRights;
  messages: Message[];
  account: Account | null | undefined;
  busy: boolean;
  chatBody: string;
  setChatBody: (v: string) => void;
  dateLabel: (v: string) => string;
  memberFor: (id: string) => { pseudo: string; photo?: string | null; photoOffset?: string | null } | undefined;
  setSelectedProfile: (id: string | null) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
  closeChat: () => void;
  onUnsend: (m: Message) => Promise<void>;
  onTranslate: (m: Message) => Promise<void>;
  translations: Record<string, string>;
  showGifPicker: boolean;
  setShowGifPicker: (v: boolean | ((o: boolean) => boolean)) => void;
  gifQuery: string;
  setGifQuery: (v: string) => void;
  gifResults: { id: string; description: string; url: string; preview: string }[];
  gifLoading: boolean;
  onSendGif: (url: string) => Promise<void>;
  typingPeer: boolean;
  onSend: (event: FormEvent) => Promise<void>;
  sendMessage: (body: string) => Promise<void>;
  phraseDraft: string;
  setPhraseDraft: (v: string) => void;
  onSavePhrase: () => Promise<void>;
  personalPhrases: string[];
  onSendPosition: () => void;
  onSendPhoto: (file: File) => Promise<void>;
  toggleRecording: () => void;
  recording: boolean;
}) {
  const {
    selectedMatch, activeMatch, selected, selectedStatus, canChat, canWriteText,
    chatCanSendText, isFreeTier, isGoldTier, showReadReceipts, rights, messages,
    account, busy, chatBody, setChatBody, dateLabel, memberFor, setSelectedProfile,
    setReportTarget, closeChat, onUnsend, onTranslate, translations, showGifPicker,
    setShowGifPicker, gifQuery, setGifQuery, gifResults, gifLoading, onSendGif,
    typingPeer, onSend, sendMessage, phraseDraft, setPhraseDraft, onSavePhrase,
    personalPhrases, onSendPosition, onSendPhoto, toggleRecording, recording,
  } = props;
  const data = { account };
  return (
'''
    + chat_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

(root / "app" / "pulse-overlays.tsx").write_text(
    '''"use client";

import type { FormEvent, RefObject } from "react";
import { Heart, MapPin, X } from "lucide-react";
import { socialHref } from "../lib/social-links";
import type { SubscriptionRights } from "../lib/subscriptions";
import { ProfileSections } from "./profile-sections";
import type { Chill, DiscoveryMemberLike, Member } from "./pulse-overlays-types";
import type { Data } from "./pulse-types";

// local alias to avoid circular imports with discovery
type DiscoveryMember = {
  id?: string;
  pseudo: string;
  age?: number | null;
  city?: string | null;
  distance?: number | null;
  photo?: string | null;
  photoOffset?: string | null;
  bio?: string | null;
  tags?: string[];
  details?: unknown;
  viewedMe?: boolean;
  liked?: boolean;
  identity?: string | null;
  healthPreference?: string | null;
  xHandle?: string | null;
  snapchatHandle?: string | null;
  instagramHandle?: string | null;
  facebookHandle?: string | null;
};

export function ApplyModal(props: {
  applyId: string;
  applyNote: string;
  setApplyNote: (v: string) => void;
  setApplyId: (id: string | null) => void;
  chills: Chill[];
  busy: boolean;
  onApply: (event: FormEvent) => void | Promise<void>;
}) {
  const { applyId, applyNote, setApplyNote, setApplyId, chills, busy, onApply } = props;
  const data = { chills };
  return (
'''
    + apply_jsx
    + "  );\n}\n\n"
    + '''export function ReportModal(props: {
  reportReason: string;
  setReportReason: (v: string) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
  busy: boolean;
  onReport: (event: FormEvent) => void | Promise<void>;
}) {
  const { reportReason, setReportReason, setReportTarget, busy, onReport } = props;
  return (
'''
    + report_jsx
    + "  );\n}\n\n"
    + '''export function ProfileDialog(props: {
  selectedProfile: string;
  profileDialog: RefObject<HTMLDialogElement | null>;
  profilePerson: DiscoveryMember | null | undefined;
  profileDetails: DiscoveryMember | null;
  profileDetailsFailed: boolean;
  preview: boolean;
  rights: SubscriptionRights;
  profileIdentity: string | null | undefined;
  profileHealth: string | null | undefined;
  profileSocials: [string, string][];
  selectedProfileMember: Member | undefined;
  busy: boolean;
  act: (payload: Record<string, unknown>, success: string) => Promise<boolean | void>;
  setSelectedProfile: (id: string | null) => void;
  setProfileDetails: (v: DiscoveryMember | null) => void;
  setProfileDetailsFailed: (v: boolean) => void;
  setReportTarget: (t: { kind: string; id: string } | null) => void;
}) {
  const {
    profileDialog, profilePerson, profileDetails, profileDetailsFailed, preview,
    rights, profileIdentity, profileHealth, profileSocials, selectedProfileMember,
    busy, act, setSelectedProfile, setProfileDetails, setProfileDetailsFailed, setReportTarget,
  } = props;
  return (
'''
    + profile_dialog_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

# Fix overlays types stub
(root / "app" / "pulse-overlays-types.ts").write_text(
    '''import type { Chill, Member } from "./pulse-types";
export type { Chill, Member };
export type DiscoveryMemberLike = Member;
''',
    encoding="utf-8",
)

(root / "app" / "pulse-notifications-panel.tsx").write_text(
    '''"use client";

import type { Notice } from "./pulse-types";

export function NotificationsPanel(props: {
  notifications: Notice[];
  dateLabel: (v: string) => string;
}) {
  const { notifications, dateLabel } = props;
  const data = { notifications };
  return (
'''
    + notifications_jsx
    + "  );\n}\n",
    encoding="utf-8",
)

print("Wrote panel modules")
print("discover", len(discover_jsx))
print("profile", len(profile_jsx))
print("chat", len(chat_jsx))
