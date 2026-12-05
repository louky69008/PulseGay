"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  CalendarDays,
  CircleHelp,
  Circle,
  CircleDot,
  Clock3,
  Handshake,
  Compass,
  Map,
  Megaphone,
  Monitor,
  Newspaper,
  Shield,
  Sparkles,
  Star,
  UsersRound,
  Video,
  Heart,
  MapPin,
  Menu,
  MessageCircle,
  UserRound,
  Search,
  SlidersHorizontal,
  LockKeyhole,
  X,
} from "lucide-react";
import { HEALTH_OPTIONS, IDENTITY_OPTIONS } from "../lib/profile-options";
import { socialHref } from "../lib/social-links";
import { ProfileSections, type PublicProfileDetails } from "./profile-sections";
import { ProfileMedia } from "./components/profile-media";
import { ProfileAbout } from "./components/profile-about";
import type { PublicProfileAbout } from "../lib/profile-about";
type ProfilePhoto = { id: string; url: string; content_type: string; is_video: boolean };
import { discoverySlots, type Advertisement } from "../lib/advertisements";
import { SponsoredCard } from "./components/sponsored-card";
import { PROFILE_ROOMS, type ProfileRoom } from "../lib/rooms";
import { filterDiscoveryMembers, isPresenceFilter, type DiscoveryFilter } from "../lib/discovery-filters";
import { AdvancedDiscoverySearch } from "./components/advanced-discovery-search";
import { advancedAgeRange, emptyAdvancedDiscovery, matchesAdvancedDiscovery, type AdvancedDiscoveryCriteria, type SearchProfile } from "../lib/advanced-discovery";
import "./discovery.css";

export type DiscoveryMember = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  age: number | null;
  photo?: string | null;
  photoOffset?: string;
  online?: boolean;
  recentlyActive?: boolean;
  presenceVisible?: boolean;
  now?: boolean;
  joined_at?: string | null;
  liked?: boolean;
  favorite?: boolean;
  xHandle?: string | null;
  snapchatHandle?: string | null;
  instagramHandle?: string | null;
  facebookHandle?: string | null;
  identity?: string | null;
  healthPreference?: string | null;
  tags?: string[];
  distance?: number | null;
  details?: PublicProfileDetails | null;
  about?: PublicProfileAbout;
  viewedMe?: boolean;
  lastSeenAt?: string | null;
  gold?: boolean;
  photos?: ProfilePhoto[];
  phrases?: string[];
  searchProfile?: SearchProfile;
  /** Appartenance aux salons des seuls profils fictifs du concepteur. */
  previewRooms?: Exclude<ProfileRoom, "general">[];
};
type Filter = DiscoveryFilter | "favorites";
const filters: { id: Filter; label: string }[] = [
  { id: "active", label: "Découvrir" },
  { id: "online", label: "En ligne" },
  { id: "recent", label: "Récents" },
  { id: "offline", label: "Hors ligne" },
  { id: "nearby", label: "À proximité" },
  { id: "new", label: "Nouveaux" },
  { id: "favorites", label: "Favoris" },
];
const filterIcons = {
  active: Compass, online: CircleDot, recent: Clock3, offline: Circle,
  nearby: MapPin, new: Sparkles, favorites: Star,
} as const;
function PresenceDot({ member }: { member: Pick<DiscoveryMember, "online" | "recentlyActive" | "presenceVisible"> }) {
  if (member.presenceVisible === false || (!member.online && !member.recentlyActive && !member.presenceVisible)) return null;
  const presence = member.online ? "online" : member.recentlyActive ? "recent" : "offline";
  const label = presence === "online" ? "En ligne" : presence === "recent" ? "Actif récemment" : "Hors ligne";
  return (
    <span
      className="discovery-presence"
      data-presence={presence}
      role="img"
      aria-label={label}
      title={label}
    />
  );
}

function lastSeenLabel(value?: string | null) {
  if (!value) return "";
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";
  const minutes = Math.max(1, Math.round((Date.now() - timestamp) / 60_000));
  if (minutes < 60) return `Vu il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Vu il y a ${hours} h`;
  return `Vu il y a ${Math.round(hours / 24)} j`;
}

function firstPhoto(m: DiscoveryMember): { url: string; is_video: boolean } | null {
  const p = m.photos?.[0] ?? (m.photo ? { url: m.photo, is_video: false } : null);
  return p && p.url ? p : null;
}

function photosOf(m: DiscoveryMember): { url: string; is_video: boolean }[] {
  const list = m.photos?.length ? m.photos : m.photo ? [{ url: m.photo, is_video: false }] : [];
  return list.filter((p) => Boolean(p.url));
}

export function Discovery({
  members,
  favoriteMembers = [],
  advertisements = [],
  advancedFilters = false,
  updatedAt,
  room = "general",
  onRoomChange,
  visibleInRoom = false,
  onRoomVisibility,
  ownId,
  ownCity,
  busy,
  preview,
  apartmentChills,
  memberNavigation,
  onApartmentChills,
  notifications,
  onNotifications,
  onDiscuss,
  ownNow,
  onToggleNow,
  ownProfile,
  onOwnProfile,
  onSignOut,
  onMessages,
  onLike,
  onFavorite,
  onReport,
  onBlock,
}: {
  members: DiscoveryMember[];
  favoriteMembers?: DiscoveryMember[];
  advertisements?: Advertisement[];
  advancedFilters?: boolean;
  updatedAt?: number;
  room?: ProfileRoom;
  onRoomChange?: (room: ProfileRoom | "after") => void;
  visibleInRoom?: boolean;
  onRoomVisibility?: (visible: boolean) => void;
  ownId: string;
  ownCity: string | null;
  busy: boolean;
  preview: boolean;
  memberNavigation: (gridSearch?: ReactNode) => ReactNode;
  apartmentChills: { id: string; title: string; city: string; date: string }[];
  onApartmentChills: (title?: string) => void;
  notifications: number;
  onNotifications: () => void;
  onDiscuss: (member: DiscoveryMember) => void;
  ownNow: boolean;
  onToggleNow: () => void;
  ownProfile: { pseudo: string; photo?: string | null };
  onOwnProfile: (section: "edit" | "albums" | "settings") => void;
  onSignOut: () => void;
  onMessages: () => void;
  onLike: (member: DiscoveryMember) => void;
  onFavorite: (member: DiscoveryMember) => void;
  onReport: (id: string) => void;
  onBlock: (member: DiscoveryMember) => void;
}) {
  const changeRoom = (next: ProfileRoom | "after") => {
    setFiltersOpen(false);
    onRoomChange?.(next);
  };
  const [filter, setFilter] = useState<Filter>("active");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchesByRoom, setSearchesByRoom] = useState<Partial<Record<ProfileRoom, AdvancedDiscoveryCriteria>>>({});
  const advancedSearch = searchesByRoom[room] ?? emptyAdvancedDiscovery;
  const setAdvancedSearch = (criteria: AdvancedDiscoveryCriteria) =>
    setSearchesByRoom((previous) => ({ ...previous, [room]: criteria }));
  const [lockedFilter, setLockedFilter] = useState(false);
  const [today] = useState(() => Date.now());
  const dialog = useRef<HTMLDialogElement>(null);
  const profileMenu = useRef<HTMLDialogElement>(null);
  const roomNavigationRef = useRef<HTMLDivElement>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const closeProfileMenu = () => profileMenu.current?.close();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<DiscoveryMember | null>(null);
  const [detailsFailed, setDetailsFailed] = useState(false);
  const real = useMemo(
    () => members.filter((member) => member.id !== ownId),
    [members, ownId],
  );
  const activeFilter = !advancedFilters && isPresenceFilter(filter) ? "active" : filter;
  const includeOralRole = room === "pompeurs";
  const shown = useMemo(() => {
    const age = advancedAgeRange(advancedSearch.minAge, advancedSearch.maxAge);
    const visibleMembers = filterDiscoveryMembers(activeFilter === "favorites" ? favoriteMembers : real, {
      filter: activeFilter === "favorites" ? "all" : activeFilter,
      ageMin: age?.min ?? 18, ageMax: age?.max ?? 120, query, city: "",
    }, advancedFilters, ownCity, updatedAt || today);
    return advancedFilters
      ? visibleMembers.filter((member) => matchesAdvancedDiscovery(member, advancedSearch, includeOralRole))
      : visibleMembers;
  }, [real, favoriteMembers, ownCity, activeFilter, query, today, updatedAt, advancedSearch, advancedFilters, includeOralRole]);
  const selected = (activeFilter === "favorites" ? favoriteMembers : real).find((member) => member.id === selectedId);
  const person = details?.id === selectedId ? details : selected;
  const identity = IDENTITY_OPTIONS.find(({ value }) => value === person?.identity)?.label;
  const healthPreference = HEALTH_OPTIONS.find(({ value }) => value === person?.healthPreference)?.label;
  const socials = [
    ["X", person?.xHandle ?? ""],
    ["Snapchat", person?.snapchatHandle ?? ""],
    ["Instagram", person?.instagramHandle ?? ""],
    ["Facebook", person?.facebookHandle ?? ""],
  ].filter(([, handle]) => handle) as [string, string][];

  useEffect(() => {
    if (!selectedId) return;
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    if (preview) return;
    const controller = new AbortController();
    void fetch(`/api/pulse?member=${encodeURIComponent(selectedId)}`, {
      cache: "no-store",
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Profil indisponible");
      const data = (await response.json()) as { member: DiscoveryMember };
      if (!controller.signal.aborted) setDetails(data.member);
    }).catch(() => {
      if (!controller.signal.aborted) setDetailsFailed(true);
    });
    return () => controller.abort();
  }, [preview, selectedId]);
  useEffect(() => {
    if (selectedId && !selected) dialog.current?.close();
  }, [selectedId, selected]);

  function renderMemberFilters() {
    return (
      <nav className="discovery-side-filters" aria-label="Filtres des membres">
        {filters.map((item) => {
          const Icon = filterIcons[item.id as keyof typeof filterIcons];
          const locked = !advancedFilters && isPresenceFilter(item.id);
          return (
            <button type="button" key={item.id} className={activeFilter === item.id ? "active" : ""}
              data-filter={item.id} aria-pressed={activeFilter === item.id} aria-disabled={locked}
              aria-label={item.label}
              title={locked ? `${item.label} · Réservé à Essentiel et Libre` : item.label}
              onClick={() => {
                if (locked) { setLockedFilter(true); return; }
                setLockedFilter(false);
                setFilter(item.id);
              }}>
              <Icon size={18} aria-hidden="true" />
              {locked && <LockKeyhole size={10} aria-hidden="true" />}
            </button>
          );
        })}
      </nav>
    );
  }

  const gridSearchButton = (
    <button type="button" className="discovery-grid-search" aria-haspopup="dialog"
      aria-controls="discovery-advanced-search" aria-label="Rechercher des membres" onClick={() => setFiltersOpen(true)}>
      <Search size={16} aria-hidden="true" /> <span>Rechercher des membres</span>
    </button>
  );

  return (
    <section className="discovery" aria-label="Découvrir des membres">
      <div className="discovery-toolbar">
        <div className="discovery-toolbar-start">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native link avoids a Vinext navigation issue observed in this app. */}
          <a className="discovery-logo" href="/" aria-label="PulseGay, accueil">
            <Heart size={31} fill="currentColor" strokeWidth={1} />
            <span aria-hidden="true">✦</span>
          </a>
        </div>
        <div className="discovery-icons">
          <button
            type="button"
            aria-label={
              searchOpen ? "Fermer la recherche" : "Rechercher des membres"
            }
            onClick={() => setSearchOpen((v) => !v)}
          >
            {searchOpen ? <X /> : <Search />}
          </button>
          <button
            type="button"
            aria-label={`Notifications${notifications ? `, ${notifications}` : ""}`}
            onClick={onNotifications}
          >
            <Bell />
            {notifications > 0 && <i aria-hidden="true" />}
          </button>
          <button
            type="button"
            aria-label={filtersOpen ? "Fermer la recherche avancée" : "Ouvrir la recherche avancée"}
            aria-controls="discovery-advanced-search"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal />
          </button>
        </div>
      </div>
      <dialog id="discovery-account-menu" ref={profileMenu} className="discovery-account-menu" aria-label="Menu PulseGay"
        onClose={() => setProfileMenuOpen(false)} onClick={(event) => {
          if (event.target === event.currentTarget) closeProfileMenu();
        }}>
        <div className="discovery-account-menu-content">
          <div className="discovery-account-header">
            {ownProfile.photo ? <img alt="" src={ownProfile.photo} /> : <UserRound size={32} aria-hidden="true" />}
            <div><strong>{ownProfile.pseudo}</strong>
              <details className="discovery-profile-submenu">
                <summary>Mon profil</summary>
                <div>
                  <button type="button" onClick={() => { closeProfileMenu(); onOwnProfile("edit"); }}>Modifier mon profil</button>
                  <button type="button" onClick={() => { closeProfileMenu(); onOwnProfile("albums"); }}>Mes albums privés</button>
                  <button type="button" onClick={() => { closeProfileMenu(); onOwnProfile("settings"); }}>Paramètres</button>
                  <button type="button" onClick={() => { closeProfileMenu(); setFilter("favorites"); }}>Favoris</button>
                  <button type="button" onClick={() => { closeProfileMenu(); onSignOut(); }}>Déconnexion</button>
                </div>
              </details>
              {ownNow && <span className="discovery-profile-now discovery-own-now">Now</span>}
            </div>
            <button type="button" autoFocus aria-label="Fermer le menu" onClick={closeProfileMenu}><X size={20} /></button>
          </div>
          <div className="discovery-now-control">
            <div><strong>Je suis libre maintenant</strong><small>Badge Now · 30 min</small></div>
            <div className="discovery-now-choice">
              <span aria-hidden="true">{ownNow ? "Oui" : "Non"}</span>
              <button className="discovery-now-switch" type="button" role="switch" aria-label="Je suis libre maintenant"
                aria-checked={ownNow} disabled={busy} onClick={onToggleNow}>
                <span aria-hidden="true" />
              </button>
            </div>
          </div>
          <nav className="discovery-account-links" aria-label="Rubriques PulseGay">
            <button type="button" className="discovery-account-link" onClick={() => { closeProfileMenu(); onRoomChange?.("general"); }}>
              <UsersRound size={18} aria-hidden="true" /> Membres
            </button>
            <button type="button" className="discovery-account-link" onClick={() => {
              closeProfileMenu();
              roomNavigationRef.current?.scrollIntoView({ block: "nearest" });
              roomNavigationRef.current?.focus({ preventScroll: true });
            }}>
              <Megaphone size={18} aria-hidden="true" /> Salons
            </button>
            <span className="discovery-account-link discovery-account-future">
              <CalendarDays size={18} aria-hidden="true" /> Annonces <small>À venir</small>
            </span>
            <span className="discovery-account-link discovery-account-future">
              <Map size={18} aria-hidden="true" /> Lieux gays <small>À venir</small>
            </span>
            <span className="discovery-account-link discovery-account-future">
              <Video size={18} aria-hidden="true" /> Vidéos <small>À venir</small>
            </span>
            <span className="discovery-account-link discovery-account-future">
              <Newspaper size={18} aria-hidden="true" /> Forum <small>À venir</small>
            </span>
            <a className="discovery-account-link" href="/abonnement">
              <Sparkles size={18} aria-hidden="true" /> Accès Premium
            </a>
            <span className="discovery-account-link discovery-account-future">
              <Shield size={18} aria-hidden="true" /> Mode discret <small>À venir</small>
            </span>
            <span className="discovery-account-link discovery-account-future">
              <CircleHelp size={18} aria-hidden="true" /> Foire aux questions <small>À venir</small>
            </span>
            <a className="discovery-account-link" href="/partenaires">
              <Handshake size={18} aria-hidden="true" /> Sites partenaires
            </a>
            <span className="discovery-account-link discovery-account-future">
              <Monitor size={18} aria-hidden="true" /> Affichage <small>À venir</small>
            </span>
            <button type="button" className="discovery-account-link" onClick={() => { closeProfileMenu(); onMessages(); }}>
              <MessageCircle size={18} aria-hidden="true" /> Messages
            </button>
          </nav>
        </div>
      </dialog>
      {room !== "general" && <div className="discovery-filter-info">
        <p>{PROFILE_ROOMS.find((entry) => entry.id === room)?.description}</p>
        <label className="consent-label"><input type="checkbox" checked={visibleInRoom} disabled={busy} onChange={(event) => onRoomVisibility?.(event.target.checked)} />
          Je souhaite afficher volontairement mon profil dans ce salon auprès des membres adultes.
        </label>
        <p>Tu peux consulter le salon sans t’y afficher. Décoche pour retirer ton profil ; cela ne modifie ni ton genre, ni tes préférences.</p>
      </div>}
      {searchOpen && (
        <div className="discovery-search">
          <Search size={18} />
          <input
            autoFocus
            type="search"
            aria-label="Rechercher par pseudo ou ville"
            placeholder="Pseudo ou ville…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      )}
      {!advancedFilters && <p className="discovery-filter-info" role={lockedFilter ? "status" : undefined}>
        Gratuit : jusqu’à 50 profils, actifs puis connexions récentes, actualisés automatiquement.
        {" "}<a href="/abonnement">Essentiel ou Libre débloquent les filtres En ligne, Récents, Hors ligne et Âge.</a>
      </p>}
      {filtersOpen && (
        <AdvancedDiscoverySearch key={room} enabled={advancedFilters} criteria={advancedSearch} currentFilter={activeFilter}
          room={room} preview={preview} onClose={() => setFiltersOpen(false)}
          onApply={(criteria, presence) => {
            setAdvancedSearch(criteria);
            if (presence) setFilter(presence);
          }}
          onReset={() => { setAdvancedSearch(emptyAdvancedDiscovery); setFilter("active"); }} />
      )}
      <div className="discovery-intro">
        <h1>{room === "general" ? "Découvrir" : PROFILE_ROOMS.find((entry) => entry.id === room)?.label}</h1>
        <p>Des personnes incroyables près de chez vous</p>
        <a className="discovery-example-link" href="/espace/carte">
          <MapPin size={14} aria-hidden="true" /> Carte
        </a>
        <a className="discovery-example-link" href="/espace/exemples">
          Voir les exemples
        </a>
      </div>
      <section className="discovery-after" aria-labelledby="discovery-after-title">
        <header>
          <CalendarDays size={20} aria-hidden="true" />
          <div><h2 id="discovery-after-title">After d’After</h2><p>Soirées en appartement</p></div>
          <button type="button" onClick={() => onApartmentChills()}>Voir les soirées</button>
        </header>
        {apartmentChills.length ? (
          <ul>
            {apartmentChills.map((chill) => (
              <li key={chill.id}>
                <button type="button" onClick={() => onApartmentChills(chill.title)}>
                  <strong>{chill.title}</strong><span>{chill.city} · {chill.date}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="discovery-after-empty">Aucune soirée à venir pour le moment.</p>}
      </section>
      {activeFilter === "nearby" && (
        <p className="discovery-context">
          À proximité signifie ici « dans la même ville »
          {ownCity
            ? ` (${ownCity})`
            : ". Ajoute ta ville dans ton profil pour utiliser ce filtre."}
        </p>
      )}
      {memberNavigation(onRoomChange ? undefined : gridSearchButton)}
      {onRoomChange && (
        <div className="discovery-room-picker" ref={roomNavigationRef} tabIndex={-1}>
          <div className="discovery-room-bar">
            <nav aria-label="Choisir un salon de profils" className="discovery-room-pills">
              {PROFILE_ROOMS.map(({ id, label }) => (
                <button key={id} type="button" className="discovery-room-pill" data-room={id}
                  aria-pressed={room === id} onClick={() => changeRoom(id)}>{label}</button>
              ))}
            </nav>
            {gridSearchButton}
          </div>
        </div>
      )}
      <div className="discovery-results">
        <div className="discovery-menu-rail">
          <button type="button" className="discovery-menu-trigger" aria-label="Ouvrir mon menu PulseGay"
            aria-controls="discovery-account-menu" aria-haspopup="dialog" aria-expanded={profileMenuOpen} onClick={() => {
              profileMenu.current?.showModal();
              setProfileMenuOpen(true);
            }}>
            <Menu size={23} aria-hidden="true" />
          </button>
          {renderMemberFilters()}
        </div>
        <div className="discovery-results-content">
          {shown.length ? (
            <div className="discovery-grid">
              {discoverySlots(shown, advertisements).map((slot) => {
                if (slot.kind === "advertisement") return <SponsoredCard key={slot.key} advertisement={slot.advertisement} />;
                const member = slot.member;
                const cardPhoto = firstPhoto(member);
                return (
                <article className="discovery-card" key={slot.key}>
                  {cardPhoto ? (
                    <div
                      className="discovery-card-photo"
                      style={{
                        backgroundImage: `url(${JSON.stringify(cardPhoto.url).slice(1, -1)})`,
                        ...(member.photoOffset && {
                          backgroundSize: "200% 300%",
                          backgroundPosition: member.photoOffset,
                        }),
                      }}
                    >
                      {cardPhoto.is_video && <span className="discovery-photo-video" title="Vidéo">▶</span>}
                    </div>
                  ) : (
                    <div className="discovery-card-photo discovery-photo-empty">
                      <span>{member.pseudo?.[0]?.toUpperCase() || "•"}</span>
                    </div>
                  )}
                  <div className="discovery-card-shade" />
                  {member.now && <span className="discovery-now-badge" title="Disponible maintenant">Now</span>}
                  <button
                    className="discovery-open-profile"
                    type="button"
                    aria-label={`Voir le profil de ${member.pseudo}`}
                    onClick={() => setSelectedId(member.id)}
                  />
                  <div className="discovery-card-copy">
                    <strong>
                      {member.pseudo}{member.age != null ? `, ${member.age}` : ""}{" "}
                      <PresenceDot member={member} />
                    </strong>
                    <small>
                      <MapPin size={12} aria-hidden="true" />
                      <span>{member.city || "Ville non indiquée"}</span>
                      {member.distance != null && <span className="discovery-distance" title="Distance approximative">· ≈ {member.distance} km</span>}
                    </small>
                  </div>
                  <button
                    className={`discovery-heart ${member.liked ? "liked" : ""}`}
                    type="button"
                    aria-label={
                      member.liked
                        ? `Retirer le J’aime pour ${member.pseudo}`
                        : `Aimer ${member.pseudo}`
                    }
                    aria-pressed={Boolean(member.liked)}
                    disabled={busy}
                    onClick={() => onLike(member)}
                  >
                    <Heart size={20} fill="currentColor" />
                  </button>
                  <button type="button" className="discovery-card-discuss" aria-label={`Discuter avec ${member.pseudo}`}
                    onClick={() => onDiscuss(member)}>
                    <MessageCircle size={20} aria-hidden="true" />
                  </button>
                  <button type="button" className="discovery-card-favorite"
                    aria-label={member.favorite ? `Retirer ${member.pseudo} des favoris` : `Ajouter ${member.pseudo} aux favoris`}
                    aria-pressed={Boolean(member.favorite)}
                    title={member.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                    disabled={busy} onClick={() => onFavorite(member)}>
                    <Star size={16} fill={member.favorite ? "currentColor" : "none"} aria-hidden="true" />
                  </button>
                  <details className="discovery-card-menu">
                    <summary aria-label={`Actions pour ${member.pseudo}`}>
                      •••
                    </summary>
                    <div>
                      {member.bio && <p>{member.bio}</p>}
                      <button type="button" onClick={() => onReport(member.id)}>
                        Signaler
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onBlock(member)}
                      >
                        Bloquer
                      </button>
                    </div>
                  </details>
                </article>
              );
              })}
            </div>
          ) : (
            <p className="app-empty">
              {activeFilter === "favorites" && !favoriteMembers.length
                ? "Aucun favori pour le moment. Clique sur l’étoile d’un profil pour l’ajouter ici."
                : real.length || favoriteMembers.length
                ? "Aucun profil ne correspond à ce filtre pour le moment."
                : "Aucun autre profil inscrit à afficher pour le moment."}
            </p>
          )}
        </div>
      </div>
      <dialog
        ref={dialog}
        className="discovery-profile"
        aria-labelledby="discovery-profile-name"
        onClose={() => {
          setSelectedId(null);
          setDetails(null);
          setDetailsFailed(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {person && selected && (
          <article>
            <header className="discovery-profile-hero">
              <ProfileMedia key={person.id} photos={photosOf(person)} pseudo={person.pseudo} offset={person.photoOffset} />
              <div className="discovery-card-shade" />
              <button className="discovery-profile-close" type="button" aria-label="Fermer le profil" onClick={() => dialog.current?.close()}><X size={20} /></button>
              <div className="discovery-profile-title">
                {person.now && <span className="discovery-profile-now">Now · Disponible maintenant</span>}
                <h2 id="discovery-profile-name">
                  {person.pseudo}{person.age != null ? `, ${person.age} ans` : ""}{" "}
                  <PresenceDot member={selected} />
                </h2>
                {person.city && <p><MapPin size={15} aria-hidden="true" /> {person.city}</p>}
                {person.distance != null && <p>À environ {person.distance} km{preview ? " · exemple" : ""}</p>}
                {person.gold && <p className="profile-gold">★ Membre Gold</p>}
                {person.lastSeenAt && <p>{lastSeenLabel(person.lastSeenAt)}</p>}
                {person.viewedMe && <p className="profile-viewed-me">👀 A consulté ton profil</p>}
              </div>            </header>
            <div className="discovery-profile-info">
              <h3>À propos</h3>
              {detailsFailed ? <p role="status">Le profil complet est momentanément indisponible.</p> : (
                <>
                  {!preview && !details && <p role="status">Chargement du profil…</p>}
                  {person.bio && <p>{person.bio}</p>}
                  {(identity || healthPreference || socials.length > 0) && (
                    <dl>
                      {identity && <div><dt>Je suis…</dt><dd>{identity}</dd></div>}
                      {healthPreference && <div><dt>Prévention et santé sexuelle</dt><dd>{healthPreference}</dd></div>}
                      {socials.map(([label, handle]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>
                            <a href={socialHref(label, handle)} target="_blank" rel="noopener noreferrer">
                              {handle}
                            </a>
                          </dd>
                        </div>
                      ))}
                  {person.tags && person.tags.length > 0 && (
                    <div>
                      <dt>Tags</dt>
                      <dd>{person.tags.join(", ")}</dd>
                    </div>
                  )}
                    </dl>
                  )}
                  <ProfileAbout about={person.about} />
                  <ProfileSections details={person.details} />
                </>
              )}
              <div className="discovery-profile-actions">
                <button type="button" className="discovery-discuss" onClick={() => {
                  dialog.current?.close();
                  onDiscuss(selected);
                }}>
                  <MessageCircle size={17} aria-hidden="true" /> Discuter
                </button>
                <button type="button" aria-pressed={Boolean(selected.liked)} disabled={busy} onClick={() => onLike(selected)}>
                  <Heart size={17} /> {selected.liked ? "Aimé" : "J’aime"}
                </button>
                <button type="button" aria-pressed={Boolean(selected.favorite)} disabled={busy} onClick={() => onFavorite(selected)}>
                  <Star size={17} fill={selected.favorite ? "currentColor" : "none"} aria-hidden="true" />
                  {selected.favorite ? "Favori" : "Ajouter aux favoris"}
                </button>
                <button type="button" onClick={() => { dialog.current?.close(); onReport(selected.id); }}>Signaler</button>
                <button type="button" disabled={busy} onClick={() => { dialog.current?.close(); onBlock(selected); }}>Bloquer</button>
              </div>
            </div>
          </article>
        )}
      </dialog>
    </section>
  );
}
