"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Home, Search, Heart, MapPin, MessageSquare, Star, UserRound, X } from "lucide-react";
import { Discovery, type DiscoveryMember } from "./discovery";
import { ProfileSections } from "./profile-sections";
import { ProfileAbout, ProfileAboutEditor } from "./components/profile-about";
import { emptyProfileAbout, type ProfileAboutDraft } from "../lib/profile-about";
import {
  CHAT_ORDER_OPTIONS,
  DEFAULT_PROFILE_DETAILS,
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
  SUBSCRIPTION_PLANS,
  TRIBES,
  parseProfileDetails,
  type ProfileDetails,
  type SubscriptionTier,
} from "../lib/profile-options";
import { socialHref } from "../lib/social-links";
import { subscriptionRights, type SubscriptionRights } from "../lib/subscriptions";
import { HOUSE_AD, type Advertisement } from "../lib/advertisements";
import { AFTER_LISTING_KINDS, type ProfileRoom, type ThemedRoom } from "../lib/rooms";
import { MessageChimeControl, useMessageChime } from "./components/message-chime-control";
import { SwipeDeck } from "./components/swipe-deck";
import { Mic, Square } from "lucide-react";
import { ProfileMedia } from "./components/profile-media";
import { demoChats, demoPhoto, isVideo, mediaAccept, typedMedia } from "./components/conversation-demo-media";
import { ChatLocationLink, ConversationLocation, CurrentLocationCard, type ChatPoint } from "./components/conversation-location";
import { ConversationTools, useConversationPanel, useConversationVisibility } from "./components/conversation-tools";
import { DirectConversation } from "./components/direct-conversation";
import { PrivateProfileAlbums } from "./components/private-profile-albums";
import { RoomNavigation } from "./components/room-navigation";
import "./matches.css";

type Account = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  age: number;
  showAge?: boolean;
  xHandle?: string;
  snapchatHandle?: string;
  instagramHandle?: string;
  facebookHandle?: string;
  identity?: string;
  identityConsent?: boolean;
  healthPreference?: string;
  healthConsent?: boolean;
  photo?: string | null;
  tags?: string[];
  distance?: number | null;
  details?: ProfileDetails;
  about?: ProfileAboutDraft;
  subscriptionTier?: SubscriptionTier;
  rights?: SubscriptionRights;
  rooms?: ThemedRoom[];
  subscriptionUntil?: string | null;
  incognito?: boolean;
  role?: string;
  phrases?: string[];
  photos?: DiscoveryMember["photos"];
  now?: boolean;
};
type Chill = {
  id: string;
  title: string;
  description: string;
  category: string;
  listing_kind?: "host" | "looking";
  city: string;
  district: string | null;
  starts_at: string;
  capacity: number;
  taken: number;
  owner_id: string;
  organizer: string;
  application_id?: string | null;
  status?: string | null;
  cancelled_at?: string | null;
  address?: string | null;
};
type Application = {
  id: string;
  chill_id: string;
  title: string;
  applicant_id: string;
  pseudo: string;
  note: string | null;
  status: string;
};
type Member = DiscoveryMember & { distance?: number | null };
type Match = {
  id: string;
  pseudo: string;
  photo: string | null;
  photoOffset?: string;
  city: string | null;
  age: number | null;
  online: boolean;
  last_message: string | null;
  last_message_at: string | null;
};
type Notice = {
  id?: string;
  chill_id?: string;
  title?: string;
  status?: string;
  cancelled_at?: string | null;
  decided_at?: string | null;
};
type ProfileView = {
  id: string;
  pseudo: string;
  city: string | null;
  photo: string | null;
  viewed_at: string;
};
export type Data = {
  account: Account | null;
  chills: Chill[];
  applications: Application[];
  members: Member[];
  likedMembers?: Member[];
  favoriteMembers?: Member[];
  matches: Match[];
  directThreads?: { id: string; pseudo: string; last_message?: string | null; last_message_at?: string | null }[];
  notifications: Notice[];
  advertisements?: Advertisement[];
};
type Message = {
  id: string;
  sender_id: string;
  body: string;
  kind?: string;
  metadata?: string | null;
  attachments?: Array<{ id: string; url: string; content_type: string }>;
  read_at?: string | null;
  created_at: string;
};
type ApiResponse = Partial<Data> & { error?: string; messages?: Message[]; typingPeer?: boolean; translation?: string | null; rights?: SubscriptionRights & { canSendText: boolean } };
type ClosedMatchMessage = { id: string; pseudo: string; created_at: string };
type ProfileDraft = {
  pseudo: string;
  bio: string;
  city: string;
  birthdate: string;
  consent: boolean;
  showAge: boolean;
  xHandle: string;
  snapchatHandle: string;
  instagramHandle: string;
  facebookHandle: string;
  identity: string;
  identityConsent: boolean;
  healthPreference: string;
  healthConsent: boolean;
  tags: string[];
  details: ProfileDetails;
  about: ProfileAboutDraft;
};
type Tab =
  | "discover"
  | "create"
  | "requests"
  | "messages"
  | "members"
  | "profile"
  | "likes"
  | "notifications";
const tabs: [Tab, string][] = [
  ["discover", "After d’After"],
  ["requests", "Mes annonces"],
  ["messages", "Messages"],
  ["members", "Profils & salons"],
  ["likes", "Likes"],
  ["profile", "Profil"],
  ["notifications", "Notifications"],
];
const mobileTabs = [
  ["discover", "After d’After", Home],
  ["members", "Profils & salons", Search],
  ["likes", "Likes", Heart],
  ["messages", "Messages", MessageSquare],
  ["profile", "Profil", UserRound],
] as const;
const empty: Data = {
  account: null,
  chills: [],
  applications: [],
  members: [],
  notifications: [],
  matches: [],
};
const categories = [
  { value: "sortie", label: "Sortie" },
  { value: "soiree", label: "Soirée en appartement" },
  { value: "rassemblement", label: "Rassemblement" },
];
const predefinedPhrases = [
  "Salut !",
  "On se retrouve où ?",
  "Tu es libre ce soir ?",
  "Merci !",
  "À bientôt !",
] as const;
const PROFILE_TAGS = [
  "sportif",
  "culturel",
  "fêtard",
  "gastronome",
  "voyageur",
  "cinéphile",
  "musicien",
  "lecteur",
  "aventurier",
  "calme",
  "sociable",
  "créatif",
  "romantique",
  "geek",
  "nature",
] as const;
const categoryLabel = (value: string) =>
  categories.find((c) => c.value === value)?.label ?? value;
function formatDate(value: string, timeZone: string = "Europe/Paris") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // Manual formatting to avoid SSR/client hydration mismatches
  const parts = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")} à ${get("hour")}:${get("minute")}`;
}
function gifUrl(metadata?: string | null) {
  try {
    const value = JSON.parse(metadata || "{}") as { url?: unknown };
    return typeof value.url === "string" ? value.url : "";
  } catch {
    return "";
  }
}
function CheckGrid({
  options,
  values,
  onChange,
  max,
}: {
  options: readonly string[];
  values: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  return (
    <div className="chip-grid">
      {options.map((option) => {
        const checked = values.includes(option);
        const full = max !== undefined && values.length >= max && !checked;
        return (
          <label className={`chip${checked ? " on" : ""}`} key={option}>
            <input
              type="checkbox"
              checked={checked}
              disabled={full}
              onChange={() =>
                onChange(
                  checked
                    ? values.filter((value) => value !== option)
                    : [...values, option],
                )
              }
            />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}
function MemberAvatar({ person }: { person: { pseudo: string; photo?: string | null; photoOffset?: string; online?: boolean } }) {
  return (
    <span
      className="match-avatar"
      aria-hidden="true"
      style={person.photoOffset && person.photo ? {
        backgroundImage: `url("${person.photo}")`,
        backgroundSize: "200% 300%",
        backgroundPosition: person.photoOffset,
      } : undefined}
    >
      {person.photo && !person.photoOffset ? (
        // eslint-disable-next-line @next/next/no-img-element -- User portrait is served from the same origin.
        <img src={person.photo} alt="" />
      ) : person.photoOffset ? null : person.pseudo.slice(0, 2).toLocaleUpperCase("fr")}
      {person.online && <span className="match-online" />}
    </span>
  );
}
function LikesPortrait({ person, matched, disabled, onProfile, onAction }: {
  person: Pick<DiscoveryMember, "pseudo" | "age" | "photo" | "photoOffset" | "online">;
  matched: boolean;
  disabled: boolean;
  onProfile: () => void;
  onAction: () => void;
}) {
  const name = `${person.pseudo}${person.age == null ? "" : `, ${person.age}`}`;
  return (
    <article className="likes-portrait">
      <button type="button" className="likes-portrait-open" onClick={onProfile} aria-label={`Voir le profil de ${name}`}>
        {person.photo && person.photoOffset ? <span className="likes-portrait-photo" aria-hidden="true"
          style={{ backgroundImage: `url(${JSON.stringify(person.photo)})`, backgroundSize: "200% 300%", backgroundPosition: person.photoOffset }} />
          : person.photo ? <img className="likes-portrait-photo" src={person.photo} alt="" />
          : <span className="likes-portrait-photo likes-portrait-fallback" aria-hidden="true">{person.pseudo[0]}</span>}
        <span className="likes-portrait-name">{name}{person.online && <i aria-label="En ligne" role="img" />}</span>
      </button>
      <button type="button" className="likes-portrait-action" onClick={onAction} disabled={disabled}
        title={matched ? "Ouvrir la discussion" : "Retirer le J’aime"}
        aria-label={matched ? `Discuter avec ${person.pseudo}` : `Retirer le J’aime pour ${person.pseudo}`}>
        <Heart size={16} fill="currentColor" aria-hidden="true" />
      </button>
    </article>
  );
}

function ageAllowed(birthdate: string) {
  const d = new Date(`${birthdate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())
  )
    age--;
  return age >= 18;
}

export default function PulseApp({
  initialTab = "discover",
  initialRoom = "general",
  previewFixture,
  accountEmail,
}: {
  initialTab?: "members" | "discover" | "profile";
  initialRoom?: ProfileRoom;
  previewFixture?: Data;
  accountEmail: string;
}) {
  const preview = Boolean(previewFixture);
  const dateLabel = (value: string) => formatDate(value, "Europe/Paris");
  const [data, setData] = useState<Data>(previewFixture ?? empty);
  const messageChime = useMessageChime(data.account?.id, preview);
  const loadVersion = useRef(0);
  const [dataUpdatedAt, setDataUpdatedAt] = useState(0);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("soiree");
  const [room, setRoom] = useState<ProfileRoom>(initialRoom);
  const activeRoom = useRef<ProfileRoom>(initialRoom);
  const [listingFilter, setListingFilter] = useState<"all" | "host" | "looking">("all");
  const [applyId, setApplyId] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState("");
  const [reportTarget, setReportTarget] = useState<{
    kind: string;
    id: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [closedReports, setClosedReports] = useState<ClosedMatchMessage[] | null>(null);
  const [loadingClosedReports, setLoadingClosedReports] = useState(false);
  const [profileViews, setProfileViews] = useState<ProfileView[]>([]);
  const [chatPanel, setChatPanel] = useConversationPanel();
  const [chatLocationOpen, setChatLocationOpen] = useState(false);
  const [currentChatLocationOpen, setCurrentChatLocationOpen] = useState(false);
  const openChatLocation = () => { setChatPanel(null); setChatLocationOpen(true); };
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [directPeer, setDirectPeer] = useState<{ id: string; pseudo: string } | null>(null);
  const [previewNowUntil, setPreviewNowUntil] = useState<number | null>(null);
  useEffect(() => {
    if (previewNowUntil === null) return;
    const timer = window.setTimeout(() => setPreviewNowUntil(null), Math.max(0, previewNowUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [previewNowUntil]);
  const [selectedProfile, setSelectedProfile] = useState<string | null>(null);
  const profileDialog = useRef<HTMLDialogElement>(null);
  const [profileDetails, setProfileDetails] = useState<DiscoveryMember | null>(null);
  const [profileDetailsFailed, setProfileDetailsFailed] = useState(false);
  const chatSession = useRef(0);
  const [likesView, setLikesView] = useState<"matches" | "outbound" | "swipe">("matches");
  const [verticalPreview, setVerticalPreview] = useState(true);
  const [likesSearchOpen, setLikesSearchOpen] = useState(false);
  const [likesQuery, setLikesQuery] = useState("");
  const normalizedLikesQuery = likesQuery.trim().toLocaleLowerCase("fr");
  const likesSearchMatch = (person: { pseudo: string }) =>
    person.pseudo.toLocaleLowerCase("fr").includes(normalizedLikesQuery);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatBody, setChatBody] = useState("");
  const [chatRevision, setChatRevision] = useState(0);
  const [chatCanSendText, setChatCanSendText] = useState<boolean | null>(null);
  const [typingPeer, setTypingPeer] = useState(false);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState<{ id: string; description: string; url: string; preview: string }[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [profile, setProfile] = useState<ProfileDraft>({    pseudo: previewFixture?.account?.pseudo ?? "",
    bio: previewFixture?.account?.bio ?? "",
    city: previewFixture?.account?.city ?? "",
    birthdate: "",
    consent: false,
    showAge: previewFixture?.account?.showAge ?? true,
    xHandle: previewFixture?.account?.xHandle ?? "",
    snapchatHandle: previewFixture?.account?.snapchatHandle ?? "",
    instagramHandle: previewFixture?.account?.instagramHandle ?? "",
    facebookHandle: previewFixture?.account?.facebookHandle ?? "",
    identity: previewFixture?.account?.identity ?? "",
    identityConsent: previewFixture?.account?.identityConsent ?? false,
    healthPreference: previewFixture?.account?.healthPreference ?? "",
    healthConsent: previewFixture?.account?.healthConsent ?? false,
    tags: previewFixture?.account?.tags ?? [],
    details: parseProfileDetails(previewFixture?.account?.details ?? DEFAULT_PROFILE_DETAILS),
    about: previewFixture?.account?.about ?? emptyProfileAbout(),
  });
  const [tagQuery, setTagQuery] = useState("");
  const [tribeQuery, setTribeQuery] = useState("");
  const [create, setCreate] = useState({
    title: "",
    description: "",
    category: "soiree",
    listing_kind: "host",
    city: "",
    district: "",
    starts_at: "",
    capacity: "6",
    address: "",
  });
  const load = useCallback(async (syncForms = true, quiet = false, signal?: AbortSignal) => {
    if (room !== activeRoom.current) return;
    if (preview) {
      setData((current) => ({
        ...current,
        members: (previewFixture?.members ?? []).filter((member) => room === "general" || member.previewRooms?.includes(room)).map((member) => ({
          ...member, favorite: current.favoriteMembers?.some((favorite) => favorite.id === member.id) ?? Boolean(member.favorite),
          liked: current.likedMembers?.some((liked) => liked.id === member.id) ?? Boolean(member.liked),
        })),
        favoriteMembers: current.favoriteMembers ?? (previewFixture?.members ?? []).filter((member) => member.favorite),
        likedMembers: current.likedMembers ?? (previewFixture?.members ?? []).filter((member) => member.liked),
      }));
      setDataUpdatedAt(Date.now());
      setLoading(false);
      return;
    }
    const version = ++loadVersion.current;
    try {
      const response = await fetch(`/api/pulse?room=${encodeURIComponent(room)}`, { cache: "no-store", signal });
      const json = (await response.json()) as ApiResponse;
      if (signal?.aborted || version !== loadVersion.current || room !== activeRoom.current) return;
      if (!response.ok)
        throw new Error(json.error || "Impossible de charger votre espace.");
      setData({
        account: json.account ?? null,
        chills: json.chills ?? [],
        applications: json.applications ?? [],
        members: json.members ?? [],
        likedMembers: json.likedMembers ?? [],
        favoriteMembers: json.favoriteMembers ?? [],
        matches: json.matches ?? [],
        directThreads: json.directThreads ?? [],
        notifications: json.notifications ?? [],
        advertisements: json.advertisements ?? [],
      });
      setDataUpdatedAt(Date.now());
      const account = json.account;
      if (account && syncForms) {
        setProfile((p) => ({
          ...p,
          pseudo: account.pseudo ?? "",
          bio: account.bio ?? "",
          city: account.city ?? "",
          showAge: account.showAge ?? true,
          xHandle: account.xHandle ?? "",
          snapchatHandle: account.snapchatHandle ?? "",
          instagramHandle: account.instagramHandle ?? "",
          facebookHandle: account.facebookHandle ?? "",
          identity: account.identity ?? "",
          identityConsent: account.identityConsent ?? false,
          healthPreference: account.healthPreference ?? "",
          healthConsent: account.healthConsent ?? false,
           tags: account.tags ?? [],
           details: parseProfileDetails(account.details),
           about: account.about ?? emptyProfileAbout(),
        }));
        setCreate((c) => ({ ...c, city: c.city || account.city || "" }));
      }
      if (!quiet) setError("");
    } catch (e) {
      if (!quiet && !signal?.aborted && version === loadVersion.current)
        setError(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [preview, room, previewFixture]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    if (preview) return;
    if (loading || busy || !data.account?.id || selectedChat || selectedMatch ||
        !["members", "likes", "messages", "profile"].includes(tab)) return;
    const controller = new AbortController();
    let inFlight = false;
    const refresh = () => {
      if (document.visibilityState !== "visible" || inFlight) return;
      inFlight = true;
      void load(false, true, controller.signal).finally(() => { inFlight = false; });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    refresh();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loading, busy, data.account?.id, selectedChat, selectedMatch, tab, load, preview]);
  const act = async (payload: Record<string, unknown>, success: string) => {
    if (preview) {
      setFlash("Mode aperçu : cette action ne sauvegarde aucune donnée.");
      if (payload.action === "favorite" && typeof payload.id === "string") {
        setData((current) => {
          const favorites = current.favoriteMembers ?? [];
          const member = current.members.find((entry) => entry.id === payload.id);
          const retained = favorites.filter((entry) => entry.id !== payload.id);
          return {
            ...current,
            members: current.members.map((entry) => entry.id === payload.id
              ? { ...entry, favorite: Boolean(payload.favorite) } : entry),
            favoriteMembers: payload.favorite && member ? [{ ...member, favorite: true }, ...retained] : retained,
          };
        });
      }
      if (payload.action === "like" && typeof payload.id === "string") {
        setData((current) => ({
          ...current,
          members: current.members.map((member) =>
            member.id === payload.id ? { ...member, liked: Boolean(payload.liked) } : member),
          favoriteMembers: current.favoriteMembers?.map((member) =>
            member.id === payload.id ? { ...member, liked: Boolean(payload.liked) } : member),
          likedMembers: payload.liked
            ? [
                ...(current.likedMembers ?? current.members.filter((member) => member.liked)).filter((member) => member.id !== payload.id),
                ...current.members.filter((member) => member.id === payload.id).map((member) => ({ ...member, liked: true })),
              ]
            : (current.likedMembers ?? current.members.filter((member) => member.liked)).filter((member) => member.id !== payload.id),
        }));
      }
      return true;
    }
    setBusy(true);
    setError("");
    setFlash("");
    try {
      const response = await fetch("/api/pulse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as ApiResponse;
      if (!response.ok) throw new Error(json.error || "Cette action n’a pas pu être effectuée. Réessayez.");
      setFlash(success);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cette action n’a pas pu être effectuée. Réessayez.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const toggleFavorite = (member: Member) => {
    const favorite = data.favoriteMembers?.some((entry) => entry.id === member.id) ?? Boolean(member.favorite);
    void act({ action: "favorite", id: member.id, favorite: !favorite },
      favorite ? "Profil retiré des favoris." : "Profil ajouté aux favoris.");
  };
  const shown = useMemo(
    () =>
      data.chills.filter(
        (c) =>
          !c.cancelled_at &&
          Date.parse(c.starts_at) > dataUpdatedAt &&
          (!category || c.category === category) &&
          (listingFilter === "all" || (c.listing_kind ?? "host") === listingFilter) &&
          (!query ||
            `${c.title} ${c.description} ${c.city} ${c.district ?? ""}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [data.chills, category, listingFilter, query, dataUpdatedAt],
  );
  const own = data.chills.filter((c) => c.owner_id === data.account?.id);
  const ownById = new Map(own.map((chill) => [chill.id, chill]));
  const received = data.applications.filter((a) => ownById.has(a.chill_id));
  const sent = data.chills.filter(
    (c) => c.owner_id !== data.account?.id && c.application_id,
  );
  const threads = [
    ...received
      .filter((a) => a.status !== "rejected")
      .map((a) => ({
        id: a.id,
        person: a.pseudo,
        title: a.title,
        cancelled: Boolean(ownById.get(a.chill_id)?.cancelled_at),
      })),
    ...sent
      .filter((chill) => chill.status !== "rejected")
      .map((chill) => ({
        id: chill.application_id!,
        person: chill.organizer,
        title: chill.title,
        cancelled: Boolean(chill.cancelled_at),
      })),
  ].filter((thread) => !thread.cancelled);
  const pinStore = "pulsegay:chat-pins:" + (preview ? "demo" : data.account?.id ?? "");
  const [pinState, setPinState] = useState<{ key: string; ids: string[] }>({ key: "", ids: [] });
  const pinned = pinState.key === pinStore ? pinState.ids : [];
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(pinStore) ?? "[]") as unknown;
      setPinState({ key: pinStore, ids: Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [] });
    } catch { setPinState({ key: pinStore, ids: [] }); }
  }, [pinStore]);
  const togglePinned = (id: string) => {
    const ids = pinned.includes(id) ? pinned.filter((entry) => entry !== id) : [id, ...pinned];
    try { localStorage.setItem(pinStore, JSON.stringify(ids)); } catch {}
    setPinState({ key: pinStore, ids });
  };
  const sortedThreads = <T extends { id: string },>(items: T[], kind: string): T[] =>
    [...items].sort((a, b) => Number(pinned.includes(kind + b.id)) - Number(pinned.includes(kind + a.id)));
  const matchIds = new Set(data.matches.map((match) => match.id));
  const outboundLikes = (data.likedMembers ?? data.members).filter(
    (member) => member.id !== data.account?.id && member.liked && !matchIds.has(member.id),
  );
  const activeMatch = data.matches.find((match) => match.id === selectedMatch);
  const chatVisibility = useConversationVisibility(selectedMatch || selectedChat
    ? (preview ? "demo" : data.account?.id ?? "") + (selectedMatch ? ":match:" + selectedMatch : ":after:" + selectedChat)
    : "");
  const visibleChatMessages = chatVisibility.visible(messages);
  const selectedApplication = data.applications.find(
    (a) => a.id === selectedChat,
  );
  const selected = data.chills.find(
    (c) =>
      c.application_id === selectedChat ||
      c.id === selectedApplication?.chill_id,
  );
  const selectedStatus = selectedApplication?.status ?? selected?.status;
  const memberFor = (id: string) =>
    data.members.find((member) => member.id === id) ??
    data.likedMembers?.find((member) => member.id === id) ??
    (data.matches.find((match) => match.id === id) as DiscoveryMember | undefined);
  const selectedProfileMember = selectedProfile
    ? memberFor(selectedProfile)
    : undefined;
  const profilePerson = (
    profileDetails?.id === selectedProfile ? profileDetails : selectedProfileMember
  ) as DiscoveryMember | undefined;
  const profileIdentity = IDENTITY_OPTIONS.find(
    ({ value }) => value === profilePerson?.identity,
  )?.label;
  const profileHealth = HEALTH_OPTIONS.find(
    ({ value }) => value === profilePerson?.healthPreference,
  )?.label;
  const profileSocials = [
    ["X", profilePerson?.xHandle],
    ["Snapchat", profilePerson?.snapchatHandle],
    ["Instagram", profilePerson?.instagramHandle],
    ["Facebook", profilePerson?.facebookHandle],
  ].filter(([, handle]) => handle) as [string, string][];
  const canChat =
    selectedMatch !== null
      ? Boolean(activeMatch)
      : !selected?.cancelled_at &&
        (selectedStatus === "pending" || selectedStatus === "accepted");
  const cancelChatRecording = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    }
    setRecording(false);
  }, []);
  const openChat = (id: string) => {
    cancelChatRecording();
    setChatLocationOpen(false);
    setCurrentChatLocationOpen(false);
    setChatPanel(null);
    chatSession.current++;
    setSelectedMatch(null);
    setSelectedChat(id);
    setChatCanSendText(null);
    setMessages(preview ? [
      { id: "preview-chill-message", sender_id: "milo", body: "Bonjour, je serais partant pour cette sortie.", created_at: new Date().toISOString() },
    ] : []);
    setChatBody("");
    setError("");
  };
  const openMatch = (id: string) => {
    cancelChatRecording();
    setChatLocationOpen(false);
    setCurrentChatLocationOpen(false);
    setChatPanel(null);
    if (!data.matches.some((match) => match.id === id)) return;
    chatSession.current++;
    setSelectedChat(null);
    setSelectedMatch(id);
    setChatCanSendText(null);
    setMessages(preview ? [
      { id: "preview-match-message", sender_id: id, body: "On se retrouve samedi ?", created_at: new Date().toISOString() },
      ...(demoChats.get("match:" + id) ?? []).map((photo) => ({ ...photo,
        attachments: !photo.expiresAt || photo.expiresAt > Date.now()
          ? [{ id: photo.id, url: photo.mediaUrl, content_type: photo.mediaType || "image/png" }] : [] })),
    ] : []);
    setChatBody("");
    setError("");
  };
  const closeChat = useCallback(() => {
    cancelChatRecording();
    setChatLocationOpen(false);
    setCurrentChatLocationOpen(false);
    setChatPanel(null);
    chatSession.current++;
    setSelectedChat(null);
    setSelectedMatch(null);
    setMessages([]);
    setChatBody("");
  }, [cancelChatRecording]);
  const [lastSelectedProfile, setLastSelectedProfile] = useState<string | null>(selectedProfile);
  if (lastSelectedProfile !== selectedProfile) {
    setLastSelectedProfile(selectedProfile);
    setProfileDetails(null);
    setProfileDetailsFailed(false);
  }
  useEffect(() => {
    if (!selectedProfile) return;
    if (profileDialog.current && !profileDialog.current.open) profileDialog.current.showModal();
    if (preview) return;
    const controller = new AbortController();
    void fetch(`/api/pulse?member=${encodeURIComponent(selectedProfile)}`, {
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Profil indisponible");
      const json = (await response.json()) as { member: DiscoveryMember };
      if (!controller.signal.aborted) setProfileDetails(json.member);
    }).catch(() => {
      if (!controller.signal.aborted) setProfileDetailsFailed(true);
    });
    return () => controller.abort();
  }, [preview, selectedProfile, data.account?.subscriptionTier]);
  useEffect(() => {
    if (selectedMatch && !data.matches.some((match) => match.id === selectedMatch)) {
      const timer = window.setTimeout(closeChat, 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [data.matches, selectedMatch, closeChat]);
  useEffect(() => {
    if (preview) return;
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !canChat) return;
    const session = chatSession.current;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        if (document.visibilityState === "visible") {
          const response = await fetch(
            `/api/pulse?${selectedMatch ? "match" : "chat"}=${encodeURIComponent(chatId)}`,
            { cache: "no-store", signal: controller.signal },
          );
          const result = (await response.json()) as ApiResponse;
          if (controller.signal.aborted || session !== chatSession.current) return;
          if (!response.ok) {
            setMessages([]);
            setError(result.error || "Chat indisponible.");
            if (selectedMatch) {
              closeChat();
              void load(false);
            }
            return;
          }
          if (result.rights) {
            setChatCanSendText(result.rights.canSendText);
            const updatedRights = result.rights;
            setData((previous) => previous.account ? ({ ...previous, account: {
              ...previous.account, subscriptionTier: updatedRights.tier, rights: updatedRights,
            } }) : previous);
          }
          const next = (result.messages ?? []).map((message) => ({ ...message,
            body: message.kind === "photo" ? "📷 Photo" : message.kind === "voice" ? "🎤 Message vocal" : message.body,
          }));
          setMessages((previous) =>
            JSON.stringify(previous) === JSON.stringify(next)
              ? previous
              : next,
          );
          setTypingPeer(selectedMatch ? Boolean(result.typingPeer) : false);
        }
      } catch {
        if (!controller.signal.aborted && session === chatSession.current)
          setError("Connexion au chat interrompue.");
      } finally {
        if (!controller.signal.aborted && session === chatSession.current) timer = setTimeout(refresh, 4000);
      }
    };
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [selectedChat, selectedMatch, canChat, chatRevision, load, closeChat, preview]);
  const onProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!data.account && !ageAllowed(profile.birthdate)) {
      setError("PulseGay est réservé aux personnes de 18 ans et plus.");
      return;
    }
    if (!data.account && !profile.consent) {
      setError("Ton consentement est nécessaire pour créer un profil.");
      return;
    }
    const ok = await act(
      { action: "profile", ...profile, details: { ...profile.details, incognito: rights.incognito && profile.details.incognito } },
      "Profil enregistré.",
    );
    if (ok) {
      if (!data.account) setTab(initialTab);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };
  const profileFormRef = useRef<HTMLFormElement>(null);
  const [profileShortcut, setProfileShortcut] = useState<"edit" | "albums" | "settings" | null>(null);
  useEffect(() => {
    if (tab !== "profile" || !profileShortcut) return;
    const target = profileShortcut === "edit" ? profileFormRef.current : document.getElementById("pulse-profile-" + profileShortcut);
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView({ block: "start" });
    target?.querySelector<HTMLElement>("summary, input, button")?.focus({ preventScroll: true });
    setProfileShortcut(null);
  }, [tab, profileShortcut]);
  const signOut = async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (response?.ok) window.location.assign("/");
    else setError("Impossible de te déconnecter. Réessaie.");
  };
  function setDetail<K extends keyof ProfileDetails>(key: K, value: ProfileDetails[K]) {
    setProfile((current) => ({
      ...current,
      details: { ...current.details, [key]: value },
    }));
  }
  const updateTrip = (index: number, patch: Partial<ProfileDetails["travel"][number]>) =>
    setDetail(
      "travel",
      profile.details.travel.map((trip, tripIndex) =>
        tripIndex === index ? { ...trip, ...patch } : trip,
      ),
    );
  const addTrip = () =>
    setDetail("travel", [
      ...profile.details.travel,
      { city: "", postal: "", start: "", end: "" },
    ].slice(0, 3));
  const removeTrip = (index: number) =>
    setDetail("travel", profile.details.travel.filter((_, tripIndex) => tripIndex !== index));
  const rights = data.account?.rights ?? subscriptionRights({ subscription_tier: data.account?.subscriptionTier,
    subscription_until: data.account?.subscriptionUntil, role: data.account?.role });
  const subscriptionTier = rights.tier;
  const subscriptionPlan =
    SUBSCRIPTION_PLANS.find((plan) => plan.id === subscriptionTier) ?? SUBSCRIPTION_PLANS[0];
  const subscriptionActive = rights.paid;
  const isAdminAccount = data.account?.role === "admin";
  const isFreeTier = subscriptionTier === "free" && !isAdminAccount;
  const showReadReceipts = rights.readReceipts;
  const matchSentCount = selectedMatch
    ? messages.filter((m) => m.sender_id === data.account?.id).length
    : 0;
  const canWriteText = preview ? rights.textLimit === null || matchSentCount < rights.textLimit : chatCanSendText === true;
  const isGoldTier = rights.unlimited;
  function selectRoom(next: ProfileRoom | "after") {
    setQuery("");
    if (next === "after") { setCategory("soiree"); setListingFilter("all"); setTab("discover"); return; }
    if (next === room) { setTab("members"); return; }
    // Invalider immédiatement les lectures du salon précédent.
    loadVersion.current++;
    activeRoom.current = next;
    setData((current) => ({ ...current, members: [] }));
    setRoom(next); setTab("members");
  }
  const onRoomVisibility = async (visible: boolean) => {
    if (room === "general") return;
    await act({ action: "room", room, visible, consent: visible }, visible
      ? "Ton profil est maintenant visible dans ce salon." : "Ton profil a été retiré de ce salon.");
  };
  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!create.starts_at) return;
    const ok = await act(
      {
        action: "create",
        ...create,
        category: create.listing_kind === "looking" ? "soiree" : create.category,
        address: create.listing_kind === "looking" ? "" : create.address,
        capacity: Number(create.capacity),
        starts_at: new Date(create.starts_at).toISOString(),
      },
      "Annonce After d’After publiée.",
    );
    if (ok) {
      setCreate((c) => ({
        ...c,
        title: "",
        description: "",
        district: "",
        starts_at: "",
        address: "",
      }));
      setCategory(create.category);
      setListingFilter(create.listing_kind === "looking" ? "looking" : "host");
      setTab("discover");
    }
  };
  const onApply = async (event: FormEvent) => {
    event.preventDefault();
    if (!applyId) return;
    const ok = await act(
      { action: "apply", id: applyId, note: applyNote },
      "Demande envoyée à l’hôte.",
    );
    if (ok) {
      setApplyId(null);
      setApplyNote("");
    }
  };
  const sendMessage = async (body: string) => {
    const trimmed = body.trim();
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !trimmed || !canChat) return;
    if (!canWriteText) {
      setError("Le chat texte nécessite l’abonnement Libre. Activez un abonnement pour écrire davantage.");
      return;
    }
    if (preview) {
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(),
        sender_id: previewFixture!.account!.id,
        body: trimmed,
        created_at: new Date().toISOString(),
      }]);
      setChatBody("");
      return;
    }
    const session = chatSession.current;
    const ok = await act(
      { action: selectedMatch ? "send-match" : "send", id: chatId, body: trimmed },
      "Message envoyé avec succès.",
    );
    if (session !== chatSession.current) return;
    if (ok) {
      setChatBody("");
      setChatRevision((revision) => revision + 1);
      if (selectedMatch && rights.typing) void act({ action: "typing", id: selectedMatch, typing: false }, "");
    } else if (selectedMatch) {
      closeChat();
      void load(false);
    }
  };
  const onUnsend = async (m: Message) => {
    if (!selectedMatch || !rights.unsend) return;
    const ok = await act({ action: "unsend", id: selectedMatch, messageId: m.id }, "");
    if (ok) setMessages((prev) => prev.filter((x) => x.id !== m.id));
  };
  const onTranslate = async (m: Message) => {
    if (!selectedMatch || !rights.translate) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/pulse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "translate", id: selectedMatch, text: m.body }),
      });
      const json = (await response.json()) as ApiResponse;
      if (!response.ok) throw new Error(json.error || "La traduction a échoué.");
      setTranslations((previous) => ({ ...previous, [m.id]: String(json.translation ?? "") }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "La traduction a échoué.");
    } finally {
      setBusy(false);
    }
  };
  const onSend = async (event: FormEvent) => {
    event.preventDefault();
    await sendMessage(chatBody);
  };
  useEffect(() => {
    if (!isGoldTier || !selectedMatch) return;
    const timer = window.setTimeout(
      () => void act({ action: "typing", id: selectedMatch, typing: chatBody.trim().length > 0 }, ""),
      900,
    );
    return () => window.clearTimeout(timer);
  }, [isGoldTier, selectedMatch, chatBody]);
  const onSendPhoto = async (file: File, ephemeral = true) => {
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !canChat) return;
    if (preview) {
      try {
        const photo = demoPhoto((selectedMatch ? "match:" : "after:") + chatId, previewFixture!.account!.id, file, ephemeral);
        setMessages((previous) => [...previous, { ...photo,
          attachments: [{ id: photo.id, url: photo.mediaUrl, content_type: file.type }] }]);
        if (photo.expiresAt) window.setTimeout(() => setMessages((previous) => previous.map((entry) =>
          entry.id === photo.id ? { ...entry, attachments: [] } : entry)), 10_000);
        setFlash("Photo ajoutée à la discussion de démo. Aucun envoi réel.");
      } catch (error) { setError(error instanceof Error ? error.message : "Photo indisponible."); }
      return;
    }
    const session = chatSession.current;
    try {
      const created = await fetch("/api/pulse", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: selectedMatch ? "send-match" : "send", id: chatId, kind: "photo" }) });
      const message = await created.json() as { messageId?: string; error?: string };
      if (session !== chatSession.current) return;
      if (!created.ok || !message.messageId) { setError(message.error ?? "Impossible de préparer la photo."); return; }
      const formData = new FormData();
      formData.append("file", file);
      if (!ephemeral) formData.append("photo_mode", "conversation");
      if (selectedMatch) {
        formData.append("match_message_id", message.messageId);
      } else {
        formData.append("message_id", message.messageId);
      }
      const upload = await fetch("/api/chat-attachment", { method: "POST", body: formData });
      if (!upload.ok) { const result = await upload.json() as { error?: string }; setError(result.error ?? "Photo non envoyée."); }
      setChatRevision((revision) => revision + 1);
    } catch {
      setError("La photo n’a pas pu être envoyée.");
    }
  };

  const sendVoiceBlob = async (blob: Blob) => {
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !canChat) return;
    if (preview) {
      setFlash("Aperçu de démonstration. Cette action n’enregistre aucune donnée.");
      return;
    }
    try {
      const response = await fetch("/api/pulse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: selectedMatch ? "send-match" : "send",
          id: chatId,
          body: "🎤 Message vocal",
          kind: "voice",
        }),
      });
      const result = (await response.json()) as { messageId?: string; error?: string };
      if (!response.ok || !result.messageId)
        throw new Error(result.error || "Le message vocal n’a pas pu être envoyé.");
      const formData = new FormData();
      const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
      formData.append("file", blob, `voice.${extension}`);
      if (selectedMatch) formData.append("match_message_id", result.messageId);
      else formData.append("message_id", result.messageId);
      const upload = await fetch("/api/voice-message", { method: "POST", body: formData });
      if (!upload.ok) throw new Error("Le fichier audio n’a pas pu être enregistré.");
      setFlash("Message vocal envoyé.");
      await load(false);
      setChatRevision((revision) => revision + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le message vocal n’a pas pu être envoyé.");
    }
  };

  const startRecording = async () => {
    if (preview) {
      setFlash("Aperçu de démonstration. Cette action n’enregistre aucune donnée.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      window.alert("L’enregistrement audio n’est pas disponible.");
      return;
    }
    const session = chatSession.current;
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== chatSession.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        recorder.stream.getTracks().forEach((track) => track.stop());
        if (session === chatSession.current) void sendVoiceBlob(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (session === chatSession.current) window.alert("Microphone refusé ou indisponible.");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const toggleRecording = () => {
    if (recording) stopRecording();
    else void startRecording();
  };

  const onSendPosition = async (position: ChatPoint) => {
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !canChat || !canWriteText) return false;
    if (preview) {
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), sender_id: previewFixture!.account!.id,
        body: "Position approximative (exemple)", kind: "position",
        metadata: JSON.stringify(position), created_at: new Date().toISOString(),
      }]);
      return true;
    }
    const session = chatSession.current;
    const ok = await act(
      { action: selectedMatch ? "send-match" : "send", id: chatId, body: "", kind: "position", metadata: position },
      "Position approximative envoyée.",
    );
    if (session === chatSession.current && ok) setChatRevision((revision) => revision + 1);
    return ok;
  };
  const loadGifs = async (search: string) => {
    setGifLoading(true);
    try {
      const response = await fetch(`/api/gif?q=${encodeURIComponent(search)}`, { cache: "no-store" });
      const data = (await response.json()) as { gifs?: typeof gifResults };
      setGifResults(data.gifs ?? []);
    } catch {
      setGifResults([]);
    } finally {
      setGifLoading(false);
    }
  };
  useEffect(() => {
    if (!showGifPicker) return;
    const timer = window.setTimeout(() => void loadGifs(gifQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [showGifPicker, gifQuery]);
  const onSendGif = async (url: string) => {
    const chatId = selectedMatch ?? selectedChat;
    if (!chatId || !canChat) return;
    setShowGifPicker(false);
    if (preview) {
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(),
        sender_id: previewFixture!.account!.id,
        body: "",
        kind: "gif",
        metadata: JSON.stringify({ url }),
        created_at: new Date().toISOString(),
      }]);
      return;
    }
    const session = chatSession.current;
    const ok = await act(
      { action: selectedMatch ? "send-match" : "send", id: chatId, body: "", kind: "gif", metadata: { url } },
      "GIF envoyé.",
    );
    if (session !== chatSession.current) return;
    if (ok) setChatRevision((revision) => revision + 1);
    else if (selectedMatch) closeChat();
  };

  const loadClosedReports = async () => {
    if (preview) {
      setClosedReports([]);
      return;
    }
    setLoadingClosedReports(true);
    setClosedReports(null);
    setError("");
    try {
      const response = await fetch("/api/pulse?match-reports=closed", { cache: "no-store" });
      if (!response.ok) throw new Error("Chargement impossible");
      const result = (await response.json()) as { reportable: ClosedMatchMessage[] };
      setClosedReports(result.reportable);
    } catch {
      setError("Impossible de charger les messages à signaler. Réessaie.");
    } finally {
      setLoadingClosedReports(false);
    }
  };
  const loadProfileViews = async () => {
    if (preview || !rights.profileViews) return;
    try {
      const response = await fetch("/api/pulse?viewed-me=1", { cache: "no-store" });
      if (!response.ok) throw new Error("Chargement impossible");
      const result = (await response.json()) as { views: ProfileView[] };
      setProfileViews(result.views ?? []);
    } catch {
      setError("Impossible de charger les vues de profil.");
    }
  };
  useEffect(() => {
    if (preview || !data.account) return;
    if (tab !== "profile") return;
    const timer = window.setTimeout(() => void loadProfileViews(), 0);
    return () => window.clearTimeout(timer);
  }, [tab, data.account?.id, rights.profileViews, preview]);
  const onReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    const ok = await act(
      { action: "report", ...reportTarget, reason: reportReason.trim() },
      "Signalement reçu.",
    );
    if (ok) {
      if (reportTarget.kind === "message") {
        setClosedReports((items) => items?.filter((item) => item.id !== reportTarget.id) ?? null);
      }
      setReportTarget(null);
      setReportReason("");
    }
  };
  const onDelete = async () => {
    if (preview) return;
    if (
      !window.confirm(
        "Supprimer définitivement votre compte et vos données PulseGay ?",
      )
    )
      return;
    const typed = window.prompt("Pour confirmer, écrivez SUPPRIMER");
    if (typed !== "SUPPRIMER") return;
    const ok = await act(
      { action: "delete", confirm: "SUPPRIMER" },
      "Compte supprimé.",
    );
    if (ok) setTab("profile");
  };
  const personalPhrases = data.account?.phrases ?? [];
  const MAX_PROFILE_PHOTOS = 6;
  const profileGallery = data.account?.photos ?? [];

  const [phraseDraft, setPhraseDraft] = useState("");

  const onSavePhrase = async () => {
    const draft = phraseDraft.trim();
    if (preview || busy || !draft || !rights.savedPhrases) return;
    const response = await fetch("/api/pulse", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: location.origin,
      },
      body: JSON.stringify({ action: "save-phrase", phrase: draft }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      setError(result.error || "Impossible d’enregistrer la phrase.");
      return;
    }
    setPhraseDraft("");
    await load(false);
  };

  const onProfilePhotoDelete = async (id: string) => {
    if (preview || busy) return;
    const response = await fetch(
      `/api/member-photo?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setFlash("Photo de profil supprimée.");
      await load(false);
    } else {
      setError("La photo de profil n’a pas pu être supprimée.");
    }
  };

  const onProfilePhotos = async (files: FileList) => {
    if (preview || busy) return;
    const existing = data.account?.photos ?? [];
    let hasVideo = existing.some((p) => p.is_video);
    let remaining = Math.max(0, MAX_PROFILE_PHOTOS - existing.length);
    for (const entry of Array.from(files)) {
      if (remaining <= 0) break;
      const file = typedMedia(entry);
      const video = isVideo(file.type);
      if (video && hasVideo) { setError("Une seule vidéo est autorisée sur la fiche."); continue; }
      const formData = new FormData();
      formData.append("file", file);
      formData.append("is_video", video ? "1" : "0");
      const response = await fetch("/api/member-photo", {
        method: "POST",
        body: formData,
      });
      if (response.ok) {
        if (video) hasVideo = true;
        remaining--;
        await load(false);
      } else {
        const payload = await response.json().catch(() => null);
        setError(payload?.error || "Ce média n’a pas pu être ajouté à la fiche.");
      }
    }
  };

  const onPortrait = async (file: File) => {
    if (preview) return;
    setBusy(true);
    setError("");
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")
        ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let portrait: Blob | null = null;
      for (const quality of [0.78, 0.65, 0.5, 0.35]) {
        portrait = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/webp", quality),
        );
        if (portrait && portrait.size <= 300_000) break;
      }
      if (
        !portrait ||
        portrait.type !== "image/webp" ||
        portrait.size > 300_000
      )
        throw new Error(
          "Impossible de préparer une photo WebP de moins de 300 Ko.",
        );
      const response = await fetch("/api/portrait", {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: portrait,
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          result.error || "La photo n’a pas pu être enregistrée.",
        );
      }
      setFlash("Photo de profil enregistrée.");
      await load(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Impossible de lire cette photo.",
      );
    } finally {
      setBusy(false);
    }
  };
  const removePortrait = async () => {
    if (preview) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/portrait", { method: "DELETE" });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(result.error || "La photo n’a pas pu être supprimée.");
      }
      setFlash("Photo supprimée.");
      await load(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Échec de la suppression.");
    } finally {
      setBusy(false);
    }
  };
  const memberNavigation = (gridSearch?: ReactNode) => {
    const sectionTabs = tabs.map(([key, label]) => (
      <button key={key} className={tab === key ? "active" : ""} aria-pressed={tab === key}
        onClick={() => setTab(key)} type="button">{label}</button>
    ));
    return (
      <nav className={gridSearch ? "app-tabs app-tabs-with-search" : "app-tabs"} aria-label="Sections de l’espace membre">
        {gridSearch ? <div className="app-tabs-scroll">{sectionTabs}</div> : sectionTabs}
        {gridSearch}
      </nav>
    );
  };
  return (
    <div
      className={`app-shell ${tab === "members" && data.account ? "is-discovery" : ""}`}
    >
      <header className="app-header">
        <div className="app-header-inner">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Le lien natif évite une erreur React constatée avec Vinext. */}
          <a className="brand" href="/">
            <span className="brand-symbol">♥</span>
            <span>
              Pulse<span>Gay</span>
            </span>
          </a>
          <div className="app-header-actions">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Même retour à l’accueil que le logo. */}
            <a href="/">Le site</a>
            {data.account && <a href="/espace/exemples">Voir les exemples</a>}
            {preview && <span>Mode concepteur</span>}
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                window.location.href = "/";
              }}
            >
              Déconnexion
            </button>
          </div>
        </div>
      </header>
      <main className="app-main">
        <div className="app-topline">
          <div>
            <h1>
              {data.account
                ? `Salut ${data.account.pseudo} 👋`
                : "Bienvenue sur PulseGay"}
            </h1>
            <p>
              {data.account
                ? "Choisis ton salon ou retrouve une annonce After d’After."
                : "Crée ton profil pour accéder aux salons et à After d’After."}
            </p>
          </div>
          {data.account && (
            <div className="app-top-actions">
              <button
                className="button button-outline"
                type="button"
                disabled={busy}
                onClick={() => void load(false)}
              >
                Actualiser
              </button>
              <button
                className="button button-gradient"
                type="button"
                onClick={() => setTab("create")}
              >
                + Publier une annonce
              </button>
            </div>
          )}
        </div>
        {preview && (
          <p className="status-line success" role="status">
            Aperçu du site : profils, distances et sorties fictifs. Aucune inscription requise.
          </p>
        )}
        {error && (
          <p className="status-line error" role="alert">
            {error}
          </p>
        )}
        {flash && (
          <p className="status-line success" role="status">
            {flash}
          </p>
        )}
        {loading ? (
          <div className="app-panel">
            <p>Chargement de votre espace…</p>
          </div>
        ) : !data.account ? (
          <Onboarding
            profile={profile}
            setProfile={setProfile}
            onSubmit={onProfile}
            busy={busy}
          />
        ) : (
          <>
            {tab !== "members" && memberNavigation()}
            {tab === "discover" && (
              <section>
                <RoomNavigation room="after" onChange={selectRoom} />
                <h2>After d’After</h2>
                <p>Soirées privées en appartement entre adultes consentants. Propose une soirée entre hommes ou publie une recherche. Chaque hôte choisit ses invités ; aucune adresse privée n’est publique.</p>
                <div className="hero-actions">
                  <button type="button" className="button button-gradient" onClick={() => { setCreate((current) => ({ ...current, category: "soiree", listing_kind: "host" })); setTab("create"); }}>J’organise une soirée</button>
                  <button type="button" className="button button-outline" onClick={() => { setCreate((current) => ({ ...current, category: "soiree", listing_kind: "looking", address: "" })); setTab("create"); }}>Je cherche une soirée</button>
                </div>
                <div className="app-filter">
                  <select aria-label="Type d’annonce After d’After" value={listingFilter} onChange={(event) => setListingFilter(event.target.value as typeof listingFilter)}><option value="all">Toutes les annonces</option>{AFTER_LISTING_KINDS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}</select>
                  <input
                    aria-label="Rechercher une annonce After d’After"
                    placeholder="Rechercher une envie ou une ville…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <select
                    aria-label="Filtrer par catégorie"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">Toutes les catégories</option>
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                {shown.length ? (
                  <div className="app-grid">
                    {shown.map((chill) => (
                      <article className="chill-card" key={chill.id}>
                        <div className="chill-card-cover">
                          <span>{chill.listing_kind === "looking" ? "Recherche de soirée" : categoryLabel(chill.category)}</span>
                        </div>
                        <div className="chill-card-body">
                          <h3>{chill.title}</h3>
                          <p>{chill.description}</p>
                          <div className="chill-meta">
                            <span>
                              ⌖ {chill.city}
                              {chill.district ? ` · ${chill.district}` : ""}
                            </span>
                            <span>◷ {dateLabel(chill.starts_at)}</span>
                            {chill.listing_kind !== "looking" && <span>♧ {chill.taken}/{chill.capacity}</span>}
                          </div>
                          <p>{chill.listing_kind === "looking" ? "Recherche publiée par" : "Organisé par"} {chill.organizer}</p>
                          {chill.owner_id === data.account?.id ? (
                            <>
                              <span className="pill-status">Ton annonce</span>
                              <div className="form-actions">
                                <button
                                  className="simple-button"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    if (window.confirm("Annuler cette annonce ?"))
                                      void act(
                                        { action: "cancel", id: chill.id },
                                        "Annonce annulée avec succès.",
                                      );
                                  }}
                                >
                                  Annuler
                                </button>
                                <button
                                  className="simple-button"
                                  type="button"
                                  onClick={() => setTab("requests")}
                                >
                                  Demandes
                                </button>
                              </div>
                            </>
                          ) : chill.application_id ? (
                            <>
                              <span
                                className={`pill-status ${chill.status ?? ""}`}
                              >
                                Demande{" "}
                                {chill.status === "accepted"
                                  ? "acceptée"
                                  : chill.status === "rejected"
                                    ? "refusée"
                                    : "en attente"}
                              </span>
                              {chill.status === "accepted" && chill.listing_kind !== "looking" && (
                                <div className="detail-panel">
                                  <strong>Adresse du rendez-vous</strong>
                                  {chill.address ||
                                    "L’hôte n’a pas encore renseigné l’adresse."}
                                </div>
                              )}
                              {(chill.status === "pending" ||
                                chill.status === "accepted") && (
                                <button
                                  type="button"
                                  className="button button-outline"
                                  onClick={() =>
                                    void openChat(chill.application_id!)
                                  }
                                >
                                  Ouvrir le chat
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              className="button button-gradient"
                              type="button"
                              onClick={() => setApplyId(chill.id)}
                              disabled={busy || chill.taken >= chill.capacity}
                            >
                              {chill.taken >= chill.capacity
                                ? "Complet"
                                : chill.listing_kind === "looking" ? "Proposer une soirée" : "Demander à participer"}
                            </button>
                          )}
                          <div className="form-actions">
                            <button
                              type="button"
                              className="simple-button"
                              onClick={() =>
                                setReportTarget({ kind: "chill", id: chill.id })
                              }
                            >
                              Signaler
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="app-empty">
                    Aucune annonce ne correspond à cette recherche pour le moment.
                    Tu peux publier la tienne.
                  </p>
                )}
              </section>
            )}
            {tab === "create" && (
              <CreateForm
                create={create}
                setCreate={setCreate}
                onSubmit={onCreate}
                busy={busy}
              />
            )}
            {tab === "requests" && (
              <section className="app-panel">
                <h2>Demandes et participations</h2>
                <p>
                  Gère les réponses reçues sur tes annonces et suis tes
                  participations.
                </p>
                <h3>Mes annonces After d’After</h3>
                {own.length ? (
                  own.map((chill) => (
                    <div className="application-row" key={chill.id}>
                      <div>
                        <strong>{chill.title}</strong>
                        <p>
                          {dateLabel(chill.starts_at)} · {chill.city}
                        </p>
                      </div>
                      {chill.cancelled_at ? (
                        <span className="pill-status rejected">Annulé</span>
                      ) : Date.parse(chill.starts_at) <= dataUpdatedAt ? (
                        <span className="pill-status">Passé</span>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Tu n’as pas encore publié d’annonce After d’After.
                  </p>
                )}
                <h3>Demandes reçues</h3>
                {received.length ? (
                  received.map((a) => (
                    <div className="application-row" key={a.id}>
                      <div>
                        <strong>{a.pseudo}</strong> · {a.title}
                        <p>{a.note || "Aucun message ajouté."}</p>
                        <span className={`pill-status ${a.status}`}>
                          {ownById.get(a.chill_id)?.cancelled_at
                            ? "Annonce annulée"
                            : a.status === "accepted"
                              ? "Acceptée"
                              : a.status === "rejected"
                                ? "Refusée"
                                : "En attente"}
                        </span>
                      </div>
                      <div className="application-actions">
                        {a.status === "pending" &&
                          !ownById.get(a.chill_id)?.cancelled_at &&
                          Date.parse(ownById.get(a.chill_id)?.starts_at ?? "") >
                            dataUpdatedAt && (
                            <>
                              <button
                                disabled={busy}
                                type="button"
                                onClick={() =>
                                  void act(
                                    {
                                      action: "decide",
                                      id: a.id,
                                      status: "accepted",
                                    },
                                    "Demande acceptée.",
                                  )
                                }
                              >
                                Accepter
                              </button>
                              <button
                                disabled={busy}
                                type="button"
                                onClick={() =>
                                  void act(
                                    {
                                      action: "decide",
                                      id: a.id,
                                      status: "rejected",
                                    },
                                    "Demande refusée.",
                                  )
                                }
                              >
                                Refuser
                              </button>
                            </>
                          )}
                        {!ownById.get(a.chill_id)?.cancelled_at &&
                          (a.status === "pending" ||
                            a.status === "accepted") && (
                            <button
                              type="button"
                              onClick={() => void openChat(a.id)}
                            >
                              Ouvrir le chat
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              kind: "member",
                              id: a.applicant_id,
                            })
                          }
                        >
                          Signaler
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Bloquer ${a.pseudo} ?`))
                              void act(
                                { action: "block", id: a.applicant_id },
                                "Membre bloqué.",
                              );
                          }}
                        >
                          Bloquer
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Aucune demande reçue pour le moment.
                  </p>
                )}
                <h3>Mes participations</h3>
                {sent.length ? (
                  sent.map((c) => (
                    <div className="application-row" key={c.id}>
                      <div>
                        <strong>{c.title}</strong>
                        <p>
                          {dateLabel(c.starts_at)} · {c.city}
                        </p>
                        <span className={`pill-status ${c.status ?? ""}`}>
                          {c.cancelled_at
                            ? "Annonce annulée"
                            : c.status === "accepted"
                              ? "Acceptée"
                              : c.status === "rejected"
                                ? "Refusée"
                                : "En attente"}
                        </span>
                        {!c.cancelled_at && c.status === "accepted" && c.listing_kind !== "looking" && (
                          <div className="detail-panel">
                            <strong>Adresse du rendez-vous</strong>
                            {c.address ||
                              "L’hôte n’a pas encore renseigné l’adresse."}
                          </div>
                        )}
                      </div>
                      {!c.cancelled_at &&
                        (c.status === "pending" || c.status === "accepted") &&
                        c.application_id && (
                          <button
                            className="simple-button"
                            type="button"
                            onClick={() => void openChat(c.application_id!)}
                          >
                            Ouvrir le chat
                          </button>
                        )}
                    </div>
                  ))
                ) : (
                  <p className="app-empty">
                    Tu n’as pas encore répondu à une annonce After d’After.
                  </p>
                )}
              </section>
            )}
            {tab === "messages" && (
              <section className="app-panel">
                <h2>Messages</h2>
                <MessageChimeControl sound={messageChime} />
                {data.matches.length > 0 && (
                  <div className="match-strip" aria-label="Tes matches">
                    <h3>Matches</h3>
                    <div className="match-strip-list">
                      {data.matches.map((match) => (
                        <button key={match.id} className="match-strip-person" type="button" onClick={() => openMatch(match.id)} aria-label={`Discuter avec ${match.pseudo}`}>
                          <MemberAvatar person={match} />
                          <span>{match.pseudo}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {!!data.directThreads?.length && (
                  <div className="conversation-group">
                    <h3>Messages directs</h3>
                    {sortedThreads(data.directThreads, "direct:").map((peer) => (
                      <button key={peer.id} className="thread-row" type="button" onClick={() => setDirectPeer(peer)}>
                        <MemberAvatar person={peer} />
                        <span className="thread-copy">
                          <strong>{peer.pseudo}{pinned.includes("direct:" + peer.id) && " · Épinglée"}</strong>
                          {peer.last_message && <small>{peer.last_message}</small>}
                        </span>
                        {peer.last_message_at && <time className="thread-time" dateTime={peer.last_message_at}>{dateLabel(peer.last_message_at)}</time>}
                      </button>
                    ))}
                  </div>
                )}
                {threads.length === 0 && data.matches.length === 0 && !data.directThreads?.length && (
                  <p className="app-empty">
                    Pour écrire à quelqu’un, ouvre son profil et choisis Discuter.
                  </p>
                )}
                {data.matches.length > 0 && (
                  <div className="conversation-group">
                    <h3>Discussions privées</h3>
                    {sortedThreads(data.matches, "match:").map((match) => (
                      <button className="thread-row match-thread" type="button" key={match.id} onClick={() => openMatch(match.id)}>
                        <MemberAvatar person={match} />
                        <span className="thread-copy">
                          <strong>{match.pseudo}{pinned.includes("match:" + match.id) && " · Épinglée"}</strong>
                          <small>{match.last_message ?? "Fais le premier pas et dis bonjour 👋"}</small>
                        </span>
                        {match.last_message_at && <time className="thread-time" dateTime={match.last_message_at}>{dateLabel(match.last_message_at)}</time>}
                        <span aria-hidden="true">›</span>
                      </button>
                    ))}
                  </div>
                )}
                {threads.length > 0 && <h3 className="conversation-heading">Discussions After d’After</h3>}
                {threads.map((thread) => (
                  <button
                    className="thread-row"
                    type="button"
                    key={thread.id}
                    onClick={() => openChat(thread.id)}
                  >
                    <span className="thread-avatar" aria-hidden="true">
                      {thread.person.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="thread-copy">
                      <strong>{thread.person}</strong>
                      <small>{thread.title}</small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
                <div className="conversation-group">
                  <button type="button" className="button button-outline" disabled={loadingClosedReports} onClick={() => void loadClosedReports()}>
                    {loadingClosedReports ? "Chargement…" : "Signaler un message d’un match terminé"}
                  </button>
                  {closedReports?.length === 0 && <p className="app-empty" role="status">Aucun message à signaler.</p>}
                  {closedReports?.map((item) => (
                    <button key={item.id} type="button" className="thread-row" onClick={() => setReportTarget({ kind: "message", id: item.id })}>
                      <span className="thread-copy">
                        <strong>Message de {item.pseudo}</strong>
                        <time dateTime={item.created_at}>{dateLabel(item.created_at)}</time>
                      </span>
                      <span>Signaler</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {tab === "members" && (
              <Discovery
                key={subscriptionTier}
                members={data.members}
                memberNavigation={memberNavigation}
                favoriteMembers={data.favoriteMembers}
                advertisements={rights.showAdvertisements ? (preview ? [HOUSE_AD] : data.advertisements ?? []) : []}
                room={room}
                onRoomChange={selectRoom}
                visibleInRoom={data.account.rooms?.includes(room as ThemedRoom) ?? false}
                onRoomVisibility={(visible) => void onRoomVisibility(visible)}
                advancedFilters={preview || rights.advancedFilters}
                updatedAt={dataUpdatedAt}
                ownId={data.account.id}
                ownCity={data.account.city}
                busy={busy}
                preview={preview}
                apartmentChills={data.chills
                  .filter((chill) => chill.category === "soiree" && chill.listing_kind !== "looking" && !chill.cancelled_at && Date.parse(chill.starts_at) > dataUpdatedAt)
                  .slice(0, 3)
                  .map((chill) => ({ id: chill.id, title: chill.title, city: chill.city, date: dateLabel(chill.starts_at) }))}
                onApartmentChills={(title) => {
                  selectRoom("after");
                  setQuery(title ?? "");
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
                notifications={data.notifications.length}
                onNotifications={() => setTab("notifications")}
                onDiscuss={(member) => setDirectPeer({ id: member.id, pseudo: member.pseudo })}
                ownProfile={data.account}
                onOwnProfile={(section) => { setProfileShortcut(section); setTab("profile"); }}
                onSignOut={() => void signOut()}
                onMessages={() => setTab("messages")}
                ownNow={preview ? previewNowUntil !== null : data.account.now === true}
                onToggleNow={() => {
                  const active = preview ? previewNowUntil !== null : data.account?.now === true;
                  if (preview) setPreviewNowUntil(active ? null : Date.now() + 30 * 60_000);
                  else void act({ action: "profile-now", enabled: !active }, active ? "Now désactivé." : "Now activé pendant 30 minutes.");
                }}
                onFavorite={toggleFavorite}
                onLike={(member) =>
                  void act(
                    { action: "like", id: member.id, liked: !member.liked },
                    member.liked ? "Like retiré." : "Profil aimé.",
                  )
                }
                onReport={(id) => setReportTarget({ kind: "member", id })}
                onBlock={(member) => {
                  if (window.confirm(`Bloquer ${member.pseudo} ?`))
                    void act(
                      { action: "block", id: member.id },
                      "Membre bloqué.",
                    );
                }}
              />
            )}
            {tab === "likes" && (
              <section className="app-panel likes-panel">
                <header className="likes-panel-header">
                  <h2>Likes</h2>
                  {likesView !== "swipe" && <button type="button" aria-label={likesSearchOpen ? "Fermer la recherche des likes" : "Rechercher dans les likes"}
                    aria-expanded={likesSearchOpen} onClick={() => {
                      if (likesSearchOpen) setLikesQuery("");
                      setLikesSearchOpen(!likesSearchOpen);
                    }}>{likesSearchOpen ? <X size={20} /> : <Search size={20} />}</button>}
                </header>
                <nav className="likes-tabs" aria-label="Vues des likes">
                  <button type="button" aria-pressed={likesView === "matches"} className={likesView === "matches" ? "active" : ""} onClick={() => setLikesView("matches")}>
                    Tu as matché <span className="likes-count">{data.matches.length}</span>
                  </button>
                  <button type="button" aria-pressed={likesView === "outbound"} className={likesView === "outbound" ? "active" : ""} onClick={() => setLikesView("outbound")}>Profils aimés</button>
                  <button type="button" aria-pressed={likesView === "swipe"} className={likesView === "swipe" ? "active" : ""} onClick={() => setLikesView("swipe")}>Swipe</button>
                </nav>
                {likesView !== "swipe" && likesSearchOpen && <input className="likes-search" type="search" autoFocus aria-label="Rechercher un pseudo"
                  placeholder="Rechercher un pseudo…" value={likesQuery} onChange={(event) => setLikesQuery(event.target.value)} />}
                <div hidden={likesView !== "swipe"}>
                  {preview && <nav className="likes-preview-mode" aria-label="Comparer les maquettes">
                    <button className="simple-button" type="button" aria-pressed={verticalPreview} onClick={() => setVerticalPreview(true)}>Défilement vertical</button>
                    <button className="simple-button" type="button" aria-pressed={!verticalPreview} onClick={() => setVerticalPreview(false)}>Swipe horizontal</button>
                  </nav>}
                  <SwipeDeck key={data.account.id} busy={busy} vertical={preview && verticalPreview}
                    members={data.members.filter((member) => member.id !== data.account?.id && !matchIds.has(member.id))}
                    onLike={(member) => act({ action: "like", id: member.id, liked: true }, "Profil aimé.")} />
                </div>
                {likesView !== "swipe" && (() => {
                  const matched = likesView === "matches";
                  const people = (matched ? data.matches : outboundLikes).filter(likesSearchMatch);
                  return people.length ? <div className="likes-portrait-grid" aria-label={matched ? "Tes matches" : "Profils aimés"}>
                    {people.map((person) => <LikesPortrait key={person.id} person={person}
                      matched={matched} disabled={busy} onProfile={() => setSelectedProfile(person.id)}
                      onAction={() => matched ? openMatch(person.id) : void act({ action: "like", id: person.id, liked: false }, "Like retiré.")} />)}
                  </div> : <p className="app-empty">{normalizedLikesQuery ? "Aucun profil ne correspond à ce pseudo." : matched
                    ? "Aucun match pour le moment. Essaie Swipe pour découvrir de nouveaux profils."
                    : "Aucun profil aimé en attente de match."}</p>;
                })()}
              </section>
            )}
            {tab === "profile" && (
              <section className="app-panel">
                <h2>Mon profil</h2>
                {(preview ? previewNowUntil !== null : data.account.now === true) && (
                  <span className="discovery-profile-now" title="Je suis libre maintenant">Now</span>
                )}
                <p>
                  Choisis les informations à afficher sur ta fiche. Ta date de
                  naissance sert à vérifier ta majorité.
                </p>
                <div className="portrait-control">
                  {data.account.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- User portrait is served from the same origin.
                    <img src={data.account.photo} alt="Votre photo de profil" />
                  ) : (
                    <span className="portrait-placeholder" aria-hidden="true">
                      {data.account.pseudo?.[0]?.toUpperCase() || "•"}
                    </span>
                  )}
                  <div>
                    {!preview && <label className="simple-button" htmlFor="portrait-input">
                      {data.account.photo
                        ? "Changer la photo"
                        : "Ajouter une photo"}
                    </label>}
                    <input
                      id="portrait-input"
                      type="file"
                      accept="image/*"
                      disabled={busy || preview}
                      hidden={preview}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void onPortrait(file);
                        event.target.value = "";
                      }}
                    />
                    <p>
                      Photos du profil : visibles par les membres qui consultent ta fiche selon tes réglages. La photo principale est préparée en
                      WebP (600 px maximum, 300 Ko).
                    </p>
                    {data.account.photo && !preview && (
                      <button
                        className="simple-button"
                        type="button"
                        disabled={busy}
                        onClick={() => void removePortrait()}
                      >
                        Supprimer la photo
                      </button>
                    )}
                    <button
                      className="button button-gradient"
                      type="button"
                      onClick={() => {
                        profileFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        profileFormRef.current
                          ?.querySelector<HTMLInputElement>("input")
                          ?.focus();
                      }}
                    >
                      Modifier le profil
                    </button>
                  </div>
                 {profileGallery.length > 0 && (
                  <div className="profile-gallery" aria-label="Photos de profil">
                    {profileGallery.map((photo, i) => (
                      <div key={photo.id} className="profile-gallery-item">
                        {photo.is_video ? (
                          <video src={photo.url} controls playsInline preload="metadata" aria-label="Vidéo de profil" />
                        ) : (
                          <img
                            src={photo.url}
                            alt={`Photo de profil ${i + 1}`}
                            loading="lazy"
                          />
                        )}
                        <button
                          className="profile-gallery-delete"
                          type="button"
                          disabled={busy}
                          aria-label="Supprimer cette photo"
                          onClick={() => void onProfilePhotoDelete(photo.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {!preview && (
                  <label className="simple-button profile-photo-upload">
                    + Ajouter une photo de profil ({profileGallery.length}/6)
                    <input
                      type="file"
                      accept={mediaAccept}
                      multiple
                      hidden
                      disabled={busy}
                      onChange={(event) => {
                        const files = event.target.files;
                        if (files?.length) void onProfilePhotos(files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                )}
                </div>
                <div className="profile-private-media">
                  <h3>Photos et vidéos privées</h3>
                  <p>Elles n’apparaissent pas sur ta fiche. Choisis avec qui partager un album depuis la discussion.</p>
                  <PrivateProfileAlbums id="pulse-profile-albums" preview={preview} />
                </div>
                <section className="profile-views" aria-labelledby="profile-views-title">
                  <h3 id="profile-views-title">Qui a vu mon profil</h3>
                  {!rights.profileViews ? <p className="app-empty">Réservé aux formules Essentiel et Libre.</p> : profileViews.length ? (
                    <ul>
                      {profileViews.map((view) => (
                        <li key={view.id + view.viewed_at}>
                          {view.photo && <img src={view.photo} alt="" width={32} height={32} />}
                          <strong>{view.pseudo}</strong>
                          {view.city && <span> · {view.city}</span>}
                          <small> · {dateLabel(view.viewed_at)}</small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="app-empty">Personne n’a encore vu ton profil.</p>
                  )}
                </section>
                <form className="form-grid" ref={profileFormRef} onSubmit={onProfile}>
                  <label className="field">
                    Pseudo
                    <input
                      required
                      minLength={2}
                      maxLength={32}
                      value={profile.pseudo}
                      onChange={(e) =>
                        setProfile({ ...profile, pseudo: e.target.value })
                      }
                    />
                  </label>
                  <div className="field">
                    <label htmlFor="profile-city">Ville</label>
                    <input
                      id="profile-city"
                      required
                      maxLength={60}
                      value={profile.city}
                      onChange={(e) =>
                        setProfile({ ...profile, city: e.target.value })
                      }
                    />
                    <a href="/espace/carte?depuis=profil">Régler ma position sur la carte</a>
                  </div>
                  <label className="field field-full">
                    Ta présentation (facultatif)
                    <textarea
                      maxLength={500}
                      value={profile.bio}
                      onChange={(e) =>
                        setProfile({ ...profile, bio: e.target.value })
                      }
                    />
                    <small>{profile.bio.length} / 500</small>
                  </label>
                  <ProfileAboutEditor value={profile.about} onChange={(about) => setProfile((current) => ({ ...current, about }))} />
                  <fieldset className="profile-section field-full">
                    <legend>Genre</legend>
                    <select
                      aria-label="Genre"
                      value={profile.details.gender}
                      onChange={(event) => setDetail("gender", event.target.value)}
                    >
                      <option value="">Je préfère ne pas dire</option>
                      {GENDER_OPTIONS.map(({ value, label }) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <p className="field-hint">Précisions (3 maximum)</p>
                    <CheckGrid
                      options={MORE_GENDER_OPTIONS}
                      values={profile.details.genderMore}
                      max={3}
                      onChange={(next) => setDetail("genderMore", next)}
                    />
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Orientation</legend>
                    <select
                      aria-label="Je suis…"
                      value={profile.identity}
                      onChange={(event) => setProfile({ ...profile, identity: event.target.value, identityConsent: false })}
                    >
                      <option value="">Je le garde pour moi</option>
                      {IDENTITY_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {profile.identity && (
                      <label className="consent-label">
                        <input type="checkbox" required checked={profile.identityConsent}
                          onChange={(event) => setProfile({ ...profile, identityConsent: event.target.checked })} />
                        <span>J’accepte que PulseGay enregistre et affiche ce choix sur mon profil aux membres majeurs inscrits.</span>
                      </label>
                    )}
                  </fieldset>
                  <div className="field field-full">
                    <div>Âge · {data.account.age} ans</div>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.showAge}
                        onChange={(e) =>
                          setProfile({ ...profile, showAge: e.target.checked })
                        }
                      />
                      <span>Afficher mon âge aux autres membres</span>
                    </label>
                  </div>
                  <fieldset className="profile-section field-full">
                    <legend>Corps et apparence</legend>
                    <div className="form-grid">
                      <label className="field">
                        Taille (cm)
                        <input
                          inputMode="numeric"
                          maxLength={3}
                          placeholder="180"
                          value={profile.details.height}
                          onChange={(event) => setDetail("height", event.target.value.replace(/\D/g, ""))}
                        />
                      </label>
                      <label className="field">
                        Poids (kg)
                        <input
                          inputMode="numeric"
                          maxLength={3}
                          placeholder="75"
                          value={profile.details.weight}
                          onChange={(event) => setDetail("weight", event.target.value.replace(/\D/g, ""))}
                        />
                      </label>
                      <label className="field">
                        Morphologie
                        <select
                          value={profile.details.morphology}
                          onChange={(event) => setDetail("morphology", event.target.value)}
                        >
                          <option value="">Je préfère ne pas dire</option>
                          {MORPHOLOGY_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        Position
                        <select
                          value={profile.details.position}
                          onChange={(event) => setDetail("position", event.target.value)}
                        >
                          <option value="">Je préfère ne pas dire</option>
                          {POSITION_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        Ethnicité
                        <select
                          value={profile.details.ethnicity}
                          onChange={(event) => setDetail("ethnicity", event.target.value)}
                        >
                          <option value="">Je préfère ne pas dire</option>
                          {ETHNICITY_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        Situation amoureuse
                        <select
                          value={profile.details.relationship}
                          onChange={(event) => setDetail("relationship", event.target.value)}
                        >
                          <option value="">Je préfère ne pas dire</option>
                          {RELATIONSHIP_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                    </div>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.showBody}
                        onChange={(event) => setDetail("showBody", event.target.checked)}
                      />
                      <span>Afficher mes attributs (taille, poids, morphologie, position…)</span>
                    </label>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.visibility.body}
                        onChange={(event) =>
                          setDetail("visibility", { ...profile.details.visibility, body: event.target.checked })
                        }
                      />
                      <span>Afficher cette section sur mon profil public</span>
                    </label>
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Mes tribus</legend>
                    <p>Choisis jusqu’à 8 tribus qui te décrivent.</p>
                    <input
                      className="filter-search"
                      placeholder="Rechercher une tribu…"
                      value={tribeQuery}
                      onChange={(event) => setTribeQuery(event.target.value)}
                    />
                    <CheckGrid
                      options={TRIBES.filter((tribe) =>
                        tribe.toLocaleLowerCase("fr").includes(tribeQuery.trim().toLocaleLowerCase("fr")),
                      )}
                      values={profile.details.tribes}
                      max={8}
                      onChange={(next) => setDetail("tribes", next)}
                    />
                    <p className="field-hint">Les tribus qui m’intéressent</p>
                    <CheckGrid
                      options={TRIBES.filter((tribe) =>
                        tribe.toLocaleLowerCase("fr").includes(tribeQuery.trim().toLocaleLowerCase("fr")),
                      )}
                      values={profile.details.interestedTribes}
                      max={8}
                      onChange={(next) => setDetail("interestedTribes", next)}
                    />
                    <p className="field-hint">Ce que je cherche</p>
                    <CheckGrid
                      options={LOOKING_FOR_OPTIONS}
                      values={profile.details.lookingFor}
                      onChange={(next) => setDetail("lookingFor", next)}
                    />
                    <p className="field-hint">Où se retrouver</p>
                    <CheckGrid
                      options={MEETING_PLACES}
                      values={profile.details.meetingPlaces}
                      onChange={(next) => setDetail("meetingPlaces", next)}
                    />
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.visibility.tribes}
                        onChange={(event) =>
                          setDetail("visibility", { ...profile.details.visibility, tribes: event.target.checked })
                        }
                      />
                      <span>Afficher mes tribus et préférences sur mon profil public</span>
                    </label>
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Voyages</legend>
                    <p>Préviens les autres de tes prochains déplacements (3 maximum).</p>
                    {profile.details.travel.map((trip, index) => (
                      <div className="travel-row" key={index}>
                        <input
                          placeholder="Ville"
                          maxLength={60}
                          value={trip.city}
                          onChange={(event) => updateTrip(index, { city: event.target.value })}
                        />
                        <input
                          placeholder="Code postal"
                          maxLength={10}
                          value={trip.postal}
                          onChange={(event) => updateTrip(index, { postal: event.target.value })}
                        />
                        <input
                          type="date"
                          aria-label="Date de début"
                          value={trip.start}
                          onChange={(event) => updateTrip(index, { start: event.target.value })}
                        />
                        <input
                          type="date"
                          aria-label="Date de fin"
                          value={trip.end}
                          onChange={(event) => updateTrip(index, { end: event.target.value })}
                        />
                        <button type="button" onClick={() => removeTrip(index)}>Supprimer</button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="simple-button"
                      disabled={profile.details.travel.length >= 3}
                      onClick={addTrip}
                    >
                      Ajouter un voyage
                    </button>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.visibility.travel}
                        onChange={(event) =>
                          setDetail("visibility", { ...profile.details.visibility, travel: event.target.checked })
                        }
                      />
                      <span>Afficher mes voyages sur mon profil public</span>
                    </label>
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Prévention et santé sexuelle</legend>
                    <select
                      aria-label="Prévention et santé sexuelle"
                      value={profile.healthPreference}
                      onChange={(event) => setProfile({ ...profile, healthPreference: event.target.value, healthConsent: false })}
                    >
                      <option value="">Je le garde pour moi</option>
                      {HEALTH_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {profile.healthPreference && (
                      <label className="consent-label">
                        <input type="checkbox" required checked={profile.healthConsent}
                          onChange={(event) => setProfile({ ...profile, healthConsent: event.target.checked })} />
                        <span>J’accepte que PulseGay enregistre et affiche ce choix sur mon profil aux membres majeurs inscrits.</span>
                      </label>
                    )}
                    <div className="form-grid">
                      <label className="field">
                        Statut VIH
                        <select
                          value={profile.details.hivStatus}
                          onChange={(event) => setDetail("hivStatus", event.target.value)}
                        >
                          <option value="">Ne pas afficher</option>
                          {HIV_STATUS_OPTIONS.filter((option) => option !== "Ne pas afficher").map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Date du dernier test
                        <input
                          type="date"
                          value={profile.details.lastTest}
                          onChange={(event) => setDetail("lastTest", event.target.value)}
                        />
                      </label>
                    </div>
                    <p className="field-hint">Protection et pratiques</p>
                    <CheckGrid
                      options={PROTECTION_OPTIONS}
                      values={profile.details.protection}
                      onChange={(next) => setDetail("protection", next)}
                    />
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.visibility.health}
                        onChange={(event) =>
                          setDetail("visibility", { ...profile.details.visibility, health: event.target.checked })
                        }
                      />
                      <span>J’accepte d’afficher ces informations de santé sur mon profil public</span>
                    </label>
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Réseaux sociaux</legend>
                    <p>Les pseudos renseignés et enregistrés sont visibles par les membres majeurs inscrits qui ouvrent ton profil.</p>
                    <div className="form-grid">
                      {([
                        ["xHandle", "X"],
                        ["snapchatHandle", "Snapchat"],
                        ["instagramHandle", "Instagram"],
                        ["facebookHandle", "Facebook"],
                      ] as const).map(([key, network]) => (
                        <label className="field" key={key}>
                          Pseudo {network} (facultatif)
                          <input
                            maxLength={31}
                            placeholder="@pseudo"
                            value={profile[key]}
                            onChange={(event) => setProfile({ ...profile, [key]: event.target.value })}
                          />
                        </label>
                      ))}
                      <label className="field">
                        Spotify (facultatif)
                        <input
                          maxLength={80}
                          placeholder="Lien ou pseudo Spotify"
                          value={profile.details.spotify}
                          onChange={(event) => setDetail("spotify", event.target.value)}
                        />
                      </label>
                      <label className="field">
                        Apple Music (facultatif)
                        <input
                          maxLength={80}
                          placeholder="Lien Apple Music"
                          value={profile.details.appleMusic}
                          onChange={(event) => setDetail("appleMusic", event.target.value)}
                        />
                      </label>
                      <label className="field">
                        SoundCloud (facultatif)
                        <input
                          maxLength={80}
                          placeholder="Lien ou pseudo SoundCloud"
                          value={profile.details.soundcloud}
                          onChange={(event) => setDetail("soundcloud", event.target.value)}
                        />
                      </label>
                    </div>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.visibility.socials}
                        onChange={(event) =>
                          setDetail("visibility", { ...profile.details.visibility, socials: event.target.checked })
                        }
                      />
                      <span>Afficher mes réseaux sociaux sur mon profil public</span>
                    </label>
                  </fieldset>
                  <fieldset className="profile-section field-full" id="pulse-profile-settings">
                    <legend>Préférences de chat et de photos</legend>
                    <div className="form-grid">
                      <label className="field">
                        Afficher en premier
                        <select
                          value={profile.details.chatOrder}
                          onChange={(event) => setDetail("chatOrder", event.target.value)}
                        >
                          <option value="">Pas de préférence</option>
                          {CHAT_ORDER_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        Images NSFW
                        <select
                          value={profile.details.nsfw}
                          onChange={(event) => setDetail("nsfw", event.target.value)}
                        >
                          {NSFW_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </label>
                    </div>
                    <p className="field-hint">Ces préférences sont visibles par les autres membres et servent à filtrer les contenus sensibles.</p>
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Abonnement</legend>
                    <p>
                      Formule actuelle : <strong>{subscriptionPlan.name}</strong> · {subscriptionPlan.price}
                      {data.account?.subscriptionUntil
                        ? ` · jusqu’au ${dateLabel(data.account.subscriptionUntil).slice(0, 12)}`
                        : ""}
                    </p>
                    <a className="simple-button" href="/abonnement">Changer d’abonnement</a>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={profile.details.hideOnline}
                        onChange={(event) => setDetail("hideOnline", event.target.checked)}
                      />
                      <span>Masquer mon statut en ligne</span>
                    </label>
                    <label className="consent-label">
                      <input
                        type="checkbox"
                        checked={rights.incognito && profile.details.incognito}
                        disabled={!subscriptionActive}
                        onChange={(event) => setDetail("incognito", event.target.checked)}
                      />
                      <span>
                        Mode incognito {subscriptionActive ? "" : "(réservé à Essentiel)"} : ne pas apparaître dans Découvrir
                      </span>
                    </label>
                    {!subscriptionActive && (
                      <p className="field-hint">
                        <a href="/abonnement">Passe à Essentiel</a> pour activer le mode incognito.
                      </p>
                    )}
                  </fieldset>
                  <fieldset className="profile-section field-full">
                    <legend>Tags</legend>
                    <p>Coche les tags qui te décrivent le mieux.</p>
                    <input
                      className="filter-search"
                      placeholder="Rechercher un tag…"
                      value={tagQuery}
                      onChange={(event) => setTagQuery(event.target.value)}
                    />
                    <div className="tag-grid">
                      {PROFILE_TAGS.filter((tag) =>
                        tag.toLocaleLowerCase("fr").includes(tagQuery.trim().toLocaleLowerCase("fr")),
                      ).map((tag) => (
                        <label className="consent-label" key={tag}>
                          <input
                            type="checkbox"
                            checked={profile.tags.includes(tag)}
                            onChange={(event) =>
                              setProfile({
                                ...profile,
                                tags: event.target.checked
                                  ? [...profile.tags, tag]
                                  : profile.tags.filter((t) => t !== tag),
                              })
                            }
                          />
                          <span>{tag}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="form-actions field-full">
                    <button
                      className="button button-gradient"
                      disabled={busy}
                      type="submit"
                    >
                      Enregistrer
                    </button>
                  </div>
                </form>
                <section className="profile-signin" aria-labelledby="profile-signin-title">
                  <h3 id="profile-signin-title">Compte de connexion</h3>
                  <label className="field">
                    Adresse e-mail
                    <input type="email" value={accountEmail} readOnly />
                  </label>
                  <a className="simple-button" href="/mot-de-passe-oublie">
                    Réinitialiser le mot de passe de mon compte
                  </a>
                </section>
                <div className="form-actions">
                  {!preview && <a
                    className="simple-button"
                    href="/api/pulse?export=1"
                    download
                  >
                    Exporter mes données
                  </a>}
                  <a className="simple-button" href="/confidentialite">
                    Confidentialité
                  </a>
                </div>
                {!preview && <div className="danger-zone">
                  <h3>Supprimer mon compte</h3>
                  <p>
                    Cette action supprime définitivement les données associées à
                    ton profil PulseGay.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onDelete()}
                    disabled={busy}
                  >
                    Supprimer mon compte
                  </button>
                </div>}
              </section>
            )}
          </>
        )}
        {data.account && tab === "notifications" && (
          <section className="app-panel" style={{ marginTop: 18 }}>
            <h2>Notifications</h2>
            {data.notifications.length === 0 && (
              <p className="app-empty">Aucune notification pour le moment.</p>
            )}
            {data.notifications.map((n, i) => (
              <div className="notice-row" key={n.id ?? i}>
                <p>
                  {n.cancelled_at
                    ? "Annonce annulée : "
                    : n.status === "accepted"
                      ? "Demande acceptée : "
                      : n.status === "rejected"
                        ? "Demande refusée : "
                        : "After d’After : "}
                  {n.title ?? "sans titre"}
                </p>
                <small>
                  {n.cancelled_at
                    ? dateLabel(n.cancelled_at)
                    : n.decided_at
                      ? dateLabel(n.decided_at)
                      : ""}
                </small>
              </div>
            ))}
          </section>
        )}
      </main>
      {data.account && (
        <nav className="app-bottom-nav" aria-label="Navigation mobile">
          {mobileTabs.map(([key, label, Icon]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              aria-pressed={tab === key}
              type="button"
              onClick={() => {
                setTab(key);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <Icon
                size={20}
                strokeWidth={tab === key ? 2.5 : 1.8}
                fill={key === "likes" && tab === key ? "currentColor" : "none"}
              />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
      {applyId && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setApplyId(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={() => setApplyId(null)}
            >
              ×
            </button>
            <h2 id="apply-title">{data.chills.find((entry) => entry.id === applyId)?.listing_kind === "looking" ? "Proposer une soirée" : "Demander à participer"}</h2>
            <p>Présente-toi brièvement à l’auteur de l’annonce. Les échanges restent privés et une réponse ne vaut jamais consentement à une pratique.</p>
            <form onSubmit={onApply}>
              <label className="field">
                Message privé à l’auteur de l’annonce
                <textarea
                  required
                  minLength={2}
                  maxLength={500}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder="Quelques mots sur toi"
                />
              </label>
              <div className="form-actions">
                <button
                  className="button button-gradient"
                  type="submit"
                  disabled={busy}
                >
                  Envoyer ma demande
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {directPeer && data.account && (
        <DirectConversation
          key={directPeer.id}
          peer={directPeer}
          viewerId={data.account.id}
          preview={preview}
          onClose={() => setDirectPeer(null)}
          onSent={() => { if (!preview) void load(false, true); }}
          onReport={(id) => {
            setDirectPeer(null);
            setReportTarget({ kind: "message", id });
          }}
          pinned={pinned.includes("direct:" + directPeer.id)}
          onPin={() => togglePinned("direct:" + directPeer.id)}
          favorite={data.favoriteMembers?.some((member) => member.id === directPeer.id) ?? false}
          onFavorite={() => void toggleFavorite(memberFor(directPeer.id) ?? { ...directPeer, age: null, city: null, bio: null })}
          onBlock={async () => {
            if (window.confirm(`Bloquer ${directPeer.pseudo} ?`) &&
                await act({ action: "block", id: directPeer.id }, "Membre bloqué.")) setDirectPeer(null);
          }}
          onReportMember={() => {
            setReportTarget({ kind: "member", id: directPeer.id });
            setDirectPeer(null);
          }}
        />
      )}
      {(selectedChat || selectedMatch) && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={closeChat}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={closeChat}
            >
              ×
            </button>
            <h2 id="chat-title">{selectedMatch ? `Discussion avec ${activeMatch?.pseudo ?? "ton match"}` : "Discussion After d’After"}</h2>
            <p>{selectedMatch ? "Une conversation privée entre vous deux" : selected?.title || "Discussion privée"}</p>
            {!canChat ? (
              <p className="app-empty">Ce chat n’est pas disponible.</p>
            ) : (
              <>
                <div className="chat-box">
                  <div className="chat-messages" aria-live="polite">
                    {visibleChatMessages.length ? (
                      visibleChatMessages.map((m) => (
                        <div
                          className={`chat-bubble ${m.sender_id === data.account?.id ? "mine" : ""}`}
                          key={m.id}
                        >
                          {m.sender_id !== data.account?.id && (
                            <button
                              type="button"
                              className="chat-sender"
                              onClick={() => setSelectedProfile(m.sender_id)}
                            >
                              <MemberAvatar person={memberFor(m.sender_id) ?? { pseudo: m.sender_id }} />
                              <span>{memberFor(m.sender_id)?.pseudo ?? m.sender_id}</span>
                            </button>
                          )}
                          {m.kind === "position" ? (
                            <ChatLocationLink metadata={m.metadata} />
                          ) : m.kind === "gif" && gifUrl(m.metadata) ? (
                            <img
                              className="chat-gif"
                              src={gifUrl(m.metadata)}
                              alt="GIF envoyé"
                            />
                          ) : (
                            m.body
                          )}
                          {m.attachments && m.attachments.length > 0 && (
                            <div style={{ marginTop: "0.5rem" }}>
                              {m.attachments.map((a) =>
                                String(a.content_type || "").startsWith("audio/") ? (
                                  <audio
                                    key={a.id}
                                    controls
                                    src={a.url}
                                    style={{ maxWidth: "100%", marginTop: "0.25rem" }}
                                  />
                                ) : isVideo(a.content_type) ? (
                                  <video key={a.id} src={a.url} controls playsInline preload="metadata"
                                    aria-label="Vidéo échangée" style={{ maxWidth: "100%", borderRadius: "0.5rem" }} />
                                ) : (
                                  <img
                                    key={a.id}
                                    src={a.url}
                                    alt="Photo"
                                    style={{ maxWidth: "100%", borderRadius: "0.5rem", marginTop: "0.25rem" }}
                                  />
                                ),
                              )}
                            </div>
                          )}
                          <small>
                            {dateLabel(m.created_at)}
                            {showReadReceipts && m.sender_id === data.account?.id && m.read_at ? <small> · Lu</small> : ""}
                          </small>
                          <div className="chat-actions">
                            <button
                              className="chat-copy"
                              type="button"
                              onClick={() => {
                                const text =
                                  m.kind === "position"
                                    ? "📍 Position partagée"
                                    : (m.body ?? "");
                                if (navigator.clipboard)
                                  void navigator.clipboard
                                    .writeText(text)
                                    .catch(() => {});
                              }}
                            >
                              Copier
                            </button>
                            {rights.unsend && m.sender_id === data.account?.id && (
                              <button className="chat-copy" type="button" onClick={() => void onUnsend(m)}>
                                Annuler
                              </button>
                            )}
                            {isGoldTier && (
                              <button className="chat-copy" type="button" onClick={() => void onTranslate(m)}>
                                Traduire
                              </button>
                            )}
                            {m.sender_id !== data.account?.id && (
                              <button
                                className="chat-report"
                                type="button"
                                onClick={() =>
                                  setReportTarget({ kind: "message", id: m.id })
                                }
                              >
                                Signaler
                              </button>
                            )}
                          </div>
                          {rights.translate && translations[m.id] ? <small>Traduction : {translations[m.id]}</small> : null}
                        </div>
                      ))
                    ) : (
                      <p className="app-empty">Aucun message pour le moment.</p>
                    )}
                  </div>
                  {showGifPicker && (
                    <div className="gif-picker">
                      <div className="gif-picker-head">
                        <input
                          aria-label="Rechercher un GIF"
                          value={gifQuery}
                          onChange={(event) => setGifQuery(event.target.value)}
                          placeholder="Chercher un GIF…"
                        />
                        <button type="button" onClick={() => setShowGifPicker(false)}>
                          Fermer
                        </button>
                      </div>
                      {gifLoading ? (
                        <p className="app-empty">Chargement des GIF…</p>
                      ) : gifResults.length ? (
                        <div className="gif-grid">
                          {gifResults.map((gif) => (
                            <button
                              key={gif.id}
                              type="button"
                              aria-label={gif.description}
                              onClick={() => void onSendGif(gif.url)}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element -- GIF preview is hosted by Tenor. */}
                              <img src={gif.preview} alt={gif.description} loading="lazy" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="app-empty">Aucun GIF trouvé.</p>
                      )}
                      <small>GIF fournis par Tenor.</small>
                    </div>
                  )}
                  {rights.typing && typingPeer && (
                    <p className="typing-line">👤 est en train d’écrire…</p>
                  )}
                  {!canWriteText && chatCanSendText !== null && (
                    <p className="typing-line">
                      {isFreeTier
                        ? "Le premier message gratuit a été utilisé. Libre permet de continuer."
                        : "Le chat texte nécessite l’abonnement Libre. Activez un abonnement pour écrire davantage."}
                    </p>
                  )}
                  {currentChatLocationOpen && <CurrentLocationCard preview={preview}
                    onClose={() => setCurrentChatLocationOpen(false)} onSend={onSendPosition} />}
                  <form className="chat-send" onSubmit={onSend}>
                    <select
                      aria-label="Phrases prédéfinies"
                      defaultValue=""
                      disabled={busy || !canChat || !canWriteText || !rights.savedPhrases}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value) void sendMessage(value);
                        e.currentTarget.value = "";
                      }}
                    >
                      <option value="">Phrases prédéfinies…</option>
                      {predefinedPhrases.map((phrase) => (
                        <option key={phrase} value={phrase}>
                          {phrase}
                        </option>
                      ))}
                    </select>
                    {rights.savedPhrases && (
                      <div className="personal-phrases" aria-label="Phrases personnelles">
                        <input
                          aria-label="Phrase personnelle à enregistrer"
                          placeholder="Phrase à enregistrer dans le chat"
                          value={phraseDraft}
                          maxLength={100}
                          disabled={busy || !rights.savedPhrases}
                          onChange={(e) => setPhraseDraft(e.target.value.slice(0, 100))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void onSavePhrase();
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={busy || !phraseDraft.trim() || !rights.savedPhrases}
                          onClick={() => void onSavePhrase()}
                        >
                          Enregistrer
                        </button>
                        {personalPhrases.length > 0 && (
                          <div className="personal-phrases-list">
                            {personalPhrases.map((phrase) => (
                              <button
                                key={phrase}
                                type="button"
                                className="personal-phrase"
                                disabled={busy || !canWriteText}
                                onClick={() => void sendMessage(phrase)}
                              >
                                {phrase}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="conversation-compose-row">
                      <ConversationTools open={chatPanel} onOpen={setChatPanel} peer={activeMatch?.pseudo}
                        onLocation={() => { setChatPanel(null); setCurrentChatLocationOpen((value) => !value); }} locationDisabled={busy || !canWriteText}
                        photos={visibleChatMessages.flatMap((message) => (message.attachments ?? [])
                          .filter((attachment) => attachment.content_type.startsWith("image/") || isVideo(attachment.content_type))
                          .map((attachment) => ({ id: attachment.id, url: attachment.url, received: message.sender_id !== data.account?.id, contentType: attachment.content_type })))}
                        onPhoto={(file, ephemeral) => void onSendPhoto(file, ephemeral)} allowPhoto={canChat && !busy}>
                        <button type="button" disabled={busy || !canWriteText} onClick={openChatLocation}>Envoyer ma position</button>
                        {activeMatch && <button type="button" onClick={() => togglePinned("match:" + activeMatch.id)}>
                          {pinned.includes("match:" + activeMatch.id) ? "Désépingler la discussion" : "Épingler la discussion"}
                        </button>}
                        {activeMatch && <PrivateProfileAlbums peer={activeMatch} preview={preview} />}
                        <button type="button" onClick={() => setChatPanel("received")}>Photos reçues</button>
                        <button type="button" onClick={chatVisibility.hidden ? chatVisibility.restore : chatVisibility.hide}>
                          {chatVisibility.hidden ? "Réafficher les messages masqués" : "Masquer les messages pour moi"}
                        </button>
                        {activeMatch && <>
                          <button type="button" onClick={() => { setChatPanel(null); toggleFavorite(memberFor(activeMatch.id) ?? { ...activeMatch, bio: null }); }}>
                            {data.favoriteMembers?.some((member) => member.id === activeMatch.id) ? "Retirer des favoris" : "Ajouter aux favoris"}
                          </button>
                          <button className="conversation-danger" type="button" onClick={() => {
                            if (window.confirm(`Bloquer ${activeMatch.pseudo} ?`)) {
                              const id = activeMatch.id;
                              void act({ action: "block", id }, "Membre bloqué.").then((ok) => { if (ok) closeChat(); });
                            }
                          }}>Bloquer ce membre</button>
                          <button className="conversation-danger" type="button" onClick={() => {
                            const id = activeMatch.id;
                            closeChat();
                            setReportTarget({ kind: "member", id });
                          }}>Signaler ce membre</button>
                        </>}
                      </ConversationTools>
                      <input
                        aria-label="Votre message"
                        enterKeyHint="send"
                        maxLength={1000}
                        value={chatBody}
                        onChange={(e) => setChatBody(e.target.value)}
                        placeholder="Écrire un message…"
                        disabled={!canWriteText}
                      />
                      <button type="submit" className="sr-only" tabIndex={-1} disabled={busy || !chatBody.trim() || !canWriteText}>Envoyer</button>
                      <button className="conversation-tool-icon" type="button" disabled={busy || !rights.voice} aria-label={recording ? "Arrêter l’enregistrement" : "Enregistrer un message vocal"} onClick={toggleRecording}>
                        {recording ? <Square size={17} aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !canWriteText}
                      aria-expanded={showGifPicker}
                      onClick={() => setShowGifPicker((open) => !open)}
                    >
                      GIF
                    </button>
                  </form>
                  {chatLocationOpen && <ConversationLocation preview={preview}
                    onClose={() => setChatLocationOpen(false)} onSend={onSendPosition} />}
                </div>
                {!selectedMatch && selectedStatus === "accepted" && selected?.listing_kind !== "looking" && (
                  <div className="detail-panel">
                    <strong>Adresse réservée aux participants acceptés</strong>
                    {selected?.address ||
                      "L’hôte n’a pas encore renseigné l’adresse."}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {reportTarget && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setReportTarget(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fermer"
              onClick={() => setReportTarget(null)}
            >
              ×
            </button>
            <h2 id="report-title">Signaler un problème</h2>
            <p>
              Explique ce qui te préoccupe. Le signalement sera transmis à
              l’équipe.
            </p>
            <form onSubmit={onReport}>
              <label className="field">
                Motif
                <textarea
                  required
                  maxLength={1000}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
              </label>
              <div className="form-actions">
                <button
                  className="button button-gradient"
                  type="submit"
                  disabled={busy}
                >
                  Envoyer le signalement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedProfile && (
        <dialog
          ref={profileDialog}
          className="discovery-profile"
          aria-labelledby="pulse-profile-name"
          onClose={() => {
            setSelectedProfile(null);
            setProfileDetails(null);
            setProfileDetailsFailed(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) profileDialog.current?.close();
          }}
        >
          {profilePerson && (
            <article>
              <header className="discovery-profile-hero">
                <ProfileMedia key={profilePerson.id} pseudo={profilePerson.pseudo} offset={profilePerson.photoOffset}
                  photos={profilePerson.photos?.length ? profilePerson.photos : profilePerson.photo ? [{ url: profilePerson.photo, is_video: false }] : []} />
                <div className="discovery-card-shade" />
                <button
                  className="discovery-profile-close"
                  type="button"
                  aria-label="Fermer le profil"
                  onClick={() => profileDialog.current?.close()}
                >
                  <X size={20} />
                </button>
                <div className="discovery-profile-title">
                  <h2 id="pulse-profile-name">
                    {profilePerson.pseudo}
                    {profilePerson.age != null ? `, ${profilePerson.age} ans` : ""}
                  </h2>
                  {profilePerson.city && (
                    <p>
                      <MapPin size={15} aria-hidden="true" /> {profilePerson.city}
                    </p>
                  )}
                  {profilePerson.distance != null && (
                    <p>À {profilePerson.distance} km</p>
                  )}
                  {rights.profileViews && profilePerson.viewedMe && (
                    <p className="profile-viewed-me">👀 A consulté ton profil</p>
                  )}
                </div>
              </header>
              <div className="discovery-profile-info">
                <h3>À propos</h3>
                {profileDetailsFailed ? (
                  <p role="status">Le profil complet est momentanément indisponible.</p>
                ) : (
                  <>
                    {!preview && !profileDetails && (
                      <p role="status">Chargement du profil…</p>
                    )}
                    {profilePerson.bio && <p>{profilePerson.bio}</p>}
                    {(profileIdentity ||
                      profileHealth ||
                      profileSocials.length > 0 ||
                      (profilePerson.tags && profilePerson.tags.length > 0)) && (
                      <dl>
                        {profileIdentity && (
                          <div>
                            <dt>Je suis…</dt>
                            <dd>{profileIdentity}</dd>
                          </div>
                        )}
                        {profileHealth && (
                          <div>
                            <dt>Prévention et santé sexuelle</dt>
                            <dd>{profileHealth}</dd>
                          </div>
                        )}
                        {profilePerson.tags && profilePerson.tags.length > 0 && (
                          <div>
                            <dt>Tags</dt>
                            <dd>{profilePerson.tags.join(", ")}</dd>
                          </div>
                        )}
                        {profileSocials.map(([label, handle]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>
                              <a
                                href={socialHref(label, handle)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {handle}
                              </a>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <ProfileAbout about={profilePerson.about} />
                    <ProfileSections details={rights.fullProfile ? profilePerson.details : null} />
                  </>
                )}
                {selectedProfileMember && (
                  <div className="discovery-profile-actions">
                    <button
                      type="button"
                      aria-pressed={Boolean(selectedProfileMember.liked)}
                      disabled={busy}
                      onClick={() =>
                        void act(
                          {
                            action: "like",
                            id: selectedProfileMember.id,
                            liked: !selectedProfileMember.liked,
                          },
                          selectedProfileMember.liked ? "Like retiré." : "Profil aimé.",
                        )
                      }
                    >
                      <Heart size={17} />{" "}
                      {selectedProfileMember.liked ? "Aimé" : "J’aime"}
                    </button>
                    <button type="button" disabled={busy}
                      aria-pressed={data.favoriteMembers?.some((member) => member.id === selectedProfileMember.id) ?? false}
                      onClick={() => toggleFavorite(selectedProfileMember)}>
                      <Star size={17} aria-hidden="true" />
                      {data.favoriteMembers?.some((member) => member.id === selectedProfileMember.id) ? "Favori" : "Ajouter aux favoris"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        profileDialog.current?.close();
                        setReportTarget({ kind: "member", id: selectedProfileMember.id });
                      }}
                    >
                      Signaler
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        profileDialog.current?.close();
                        if (window.confirm(`Bloquer ${selectedProfileMember.pseudo} ?`))
                          void act(
                            { action: "block", id: selectedProfileMember.id },
                            "Membre bloqué.",
                          );
                      }}
                    >
                      Bloquer
                    </button>
                  </div>
                )}
              </div>
            </article>
          )}
        </dialog>
      )}
    </div>
  );
}

function Onboarding({
  profile,
  setProfile,
  onSubmit,
  busy,
}: {
  profile: ProfileDraft;
  setProfile: (profile: ProfileDraft) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Commence par te présenter</h2>
      <p>
        Ton profil sera visible par les autres membres. PulseGay est réservé aux
        personnes majeures.
      </p>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="field">
          Pseudo
          <input
            required
            minLength={2}
            maxLength={32}
            value={profile.pseudo}
            onChange={(e) => setProfile({ ...profile, pseudo: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={profile.city}
            onChange={(e) => setProfile({ ...profile, city: e.target.value })}
          />
        </label>
        <label className="field field-full">
          Quelques mots sur toi
          <textarea
            maxLength={500}
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Tes envies de sorties, ce que tu aimes partager…"
          />
        </label>
        <label className="field">
          Date de naissance
          <input
            required
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            value={profile.birthdate}
            onChange={(e) =>
              setProfile({ ...profile, birthdate: e.target.value })
            }
          />
        </label>
        <label className="consent-label field-full">
          <input
            required
            type="checkbox"
            checked={profile.consent}
            onChange={(e) =>
              setProfile({ ...profile, consent: e.target.checked })
            }
          />
          <span>
            Je consens librement au traitement de mon profil et de mon
            appartenance à une communauté gay et bi pour utiliser PulseGay. Je
            confirme avoir au moins 18 ans.{" "}
            <a
              href="/confidentialite"
              target="_blank"
              rel="noopener noreferrer"
            >
              Lire la politique de confidentialité
            </a>
            .
          </span>
        </label>
        <fieldset className="profile-section field-full">
          <legend>Tags</legend>
          <p>Coche les tags qui te décrivent le mieux.</p>
          <div className="tag-grid">
            {PROFILE_TAGS.map((tag) => (
              <label className="consent-label" key={tag}>
                <input
                  type="checkbox"
                  checked={profile.tags.includes(tag)}
                  onChange={(event) =>
                    setProfile({
                      ...profile,
                      tags: event.target.checked
                        ? [...profile.tags, tag]
                        : profile.tags.filter((t) => t !== tag),
                    })
                  }
                />
                <span>{tag}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            disabled={busy}
            type="submit"
          >
            Créer mon profil
          </button>
        </div>
      </form>
    </section>
  );
}

function CreateForm({
  create,
  setCreate,
  onSubmit,
  busy,
}: {
  create: {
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
  setCreate: (c: {
    title: string;
    description: string;
    category: string;
    listing_kind: string;
    city: string;
    district: string;
    starts_at: string;
    capacity: string;
    address: string;
  }) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <section className="app-panel">
      <h2>Publier dans After d’After</h2>
      <p>
        Donne assez de détails pour que les membres sachent à quoi s’attendre.
        L’adresse exacte reste réservée aux participants acceptés.
      </p>
      <form className="form-grid" onSubmit={onSubmit}>
        <label className="field field-full">Type d’annonce
          <select aria-label="Type d’annonce" value={create.listing_kind} onChange={(event) => setCreate({ ...create, listing_kind: event.target.value,
            ...(event.target.value === "looking" ? { category: "soiree", address: "" } : {}) })}>
            {AFTER_LISTING_KINDS.map((entry) => <option value={entry.id} key={entry.id}>{entry.label}</option>)}
          </select>
        </label>
        {create.listing_kind === "looking" && <p className="field-full">Indique la ville, la date souhaitée et tes attentes. Les organisateurs pourront te proposer leur soirée en privé. Aucune adresse n’est demandée.</p>}
        <label className="field field-full">
          Titre
          <input
            required
            minLength={3}
            maxLength={90}
            value={create.title}
            onChange={(e) => setCreate({ ...create, title: e.target.value })}
            placeholder="Ex. Un verre après le travail"
          />
        </label>
        <label className="field field-full">
          Description
          <textarea
            required
            minLength={5}
            maxLength={2000}
            value={create.description}
            onChange={(e) =>
              setCreate({ ...create, description: e.target.value })
            }
            placeholder="L’ambiance, le programme, les infos utiles…"
          />
        </label>
        <label className="field">
          Catégorie
          <select
            value={create.category}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, category: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nombre de places
          <input
            required
            type="number"
            min="1"
            max="150"
            value={create.capacity}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, capacity: e.target.value })}
          />
        </label>
        <label className="field">
          Ville
          <input
            required
            maxLength={60}
            value={create.city}
            onChange={(e) => setCreate({ ...create, city: e.target.value })}
          />
        </label>
        <label className="field">
          Quartier
          <input
            maxLength={70}
            value={create.district}
            onChange={(e) => setCreate({ ...create, district: e.target.value })}
          />
        </label>
        <label className="field">
          Date et heure
          <input
            required
            type="datetime-local"
            value={create.starts_at}
            onChange={(e) =>
              setCreate({ ...create, starts_at: e.target.value })
            }
          />
        </label>
        <label className="field">
          Adresse exacte (privée)
          <input
            maxLength={240}
            value={create.address}
            disabled={create.listing_kind === "looking"}
            onChange={(e) => setCreate({ ...create, address: e.target.value })}
          />
        </label>
        <div className="form-actions field-full">
          <button
            className="button button-gradient"
            type="submit"
            disabled={busy}
          >
            Publier l’annonce
          </button>
        </div>
      </form>
    </section>
  );
}

export { PulseApp };
