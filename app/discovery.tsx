"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarDays,
  Heart,
  MapPin,
  MessageSquare,
  Search,
  SlidersHorizontal,
  LockKeyhole,
  UserRound,
  X,
} from "lucide-react";
import { HEALTH_OPTIONS, IDENTITY_OPTIONS } from "../lib/profile-options";
import { socialHref } from "../lib/social-links";
import { ProfileSections, type PublicProfileDetails } from "./profile-sections";
import type { ProfilePhoto } from "../lib/pulse";
import { discoverySlots, type Advertisement } from "../lib/advertisements";
import { SponsoredCard } from "./components/sponsored-card";
import { PROFILE_ROOMS, type ProfileRoom } from "../lib/rooms";
import { filterDiscoveryMembers, type DiscoveryFilter } from "../lib/discovery-filters";
import { formatDistance } from "../lib/geo";
import "./discovery.css";

export type DiscoveryMember = {
  id: string;
  pseudo: string;
  bio: string | null;
  city: string | null;
  /** Quartier / arrondissement affiché sur la card (ex. Lyon 8e). */
  district?: string | null;
  age: number | null;
  photo?: string | null;
  photoOffset?: string;
  online?: boolean;
  recentlyActive?: boolean;
  joined_at?: string | null;
  liked?: boolean;
  xHandle?: string | null;
  snapchatHandle?: string | null;
  instagramHandle?: string | null;
  facebookHandle?: string | null;
  identity?: string | null;
  healthPreference?: string | null;
  tags?: string[];
  distance?: number | null;
  details?: PublicProfileDetails | null;
  viewedMe?: boolean;
  lastSeenAt?: string | null;
  gold?: boolean;
  photos?: ProfilePhoto[];
  phrases?: string[];
};
type Filter = DiscoveryFilter;
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "Découvrir" },
  { id: "online", label: "En ligne" },
  { id: "recent", label: "Récents" },
  { id: "nearby", label: "À proximité" },
  { id: "new", label: "Nouveaux" },
];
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

/** Badge carte : now (vert) ou il y a X min/h (orange). */
function presenceBadge(member: DiscoveryMember): { text: string; away: boolean } | null {
  if (member.online) return { text: "now", away: false };
  if (!member.recentlyActive) return null;
  if (member.lastSeenAt) {
    const timestamp = Date.parse(member.lastSeenAt);
    if (Number.isFinite(timestamp)) {
      const minutes = Math.max(1, Math.round((Date.now() - timestamp) / 60_000));
      if (minutes < 60) return { text: `il y a ${minutes} min`, away: true };
      const hours = Math.round(minutes / 60);
      if (hours < 24) return { text: `il y a ${hours} h`, away: true };
      return { text: `il y a ${Math.round(hours / 24)} j`, away: true };
    }
  }
  return { text: "il y a un moment", away: true };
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
  advertisements = [],
  advancedFilters = false,
  updatedAt,
  room = "general",
  visibleInRoom = false,
  onRoomVisibility,
  multiRooms = false,
  onUpgradeMultiRooms,
  onLikes,
  onMessages,
  onProfile,
  ownId,
  ownCity,
  busy,
  preview,
  apartmentChills,
  onApartmentChills,
  notifications,
  onNotifications,
  onLike,
  onChat,
  canChatWith,
  onReport,
  onBlock,
}: {
  members: DiscoveryMember[];
  advertisements?: Advertisement[];
  advancedFilters?: boolean;
  updatedAt?: number;
  room?: ProfileRoom;
  visibleInRoom?: boolean;
  onRoomVisibility?: (visible: boolean) => void;
  multiRooms?: boolean;
  onUpgradeMultiRooms?: () => void;
  onLikes?: () => void;
  onMessages?: () => void;
  onProfile?: () => void;
  ownId: string;
  ownCity: string | null;
  busy: boolean;
  preview: boolean;
  apartmentChills: { id: string; title: string; city: string; date: string }[];
  onApartmentChills: (title?: string) => void;
  notifications: number;
  onNotifications: () => void;
  onLike: (member: DiscoveryMember) => void;
  onChat?: (member: DiscoveryMember) => void;
  canChatWith?: (memberId: string) => boolean;
  onReport: (id: string) => void;
  onBlock: (member: DiscoveryMember) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [ageMin, setAgeMin] = useState(18);
  const [ageMax, setAgeMax] = useState(120);
  const [lockedFilter, setLockedFilter] = useState(false);
  const [today] = useState(() => Date.now());
  const dialog = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<DiscoveryMember | null>(null);
  const [detailsFailed, setDetailsFailed] = useState(false);
  const [heroIdx, setHeroIdx] = useState(0);
  const real = useMemo(
    () => members.filter((member) => member.id !== ownId),
    [members, ownId],
  );
  const activeFilter = !advancedFilters && (filter === "online" || filter === "recent") ? "all" : filter;
  const shown = useMemo(() => filterDiscoveryMembers(real, {
    filter: activeFilter, ageMin, ageMax, query, city: "",
  }, advancedFilters, ownCity, updatedAt || today), [real, ownCity, activeFilter, query, today, updatedAt, ageMin, ageMax, advancedFilters]);
  const selected = real.find((member) => member.id === selectedId);
  const person = details?.id === selectedId ? details : selected;
  const heroPhotos = selected && person ? photosOf(person) : [];
  const activeHeroIdx = heroPhotos.length ? Math.min(heroIdx, heroPhotos.length - 1) : 0;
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

  const photoCount = (m: DiscoveryMember) => photosOf(m).length;

  return (
    <section
      className={`discovery discovery-theme-${room}`}
      aria-label="Découvrir des membres"
      data-room={room}
    >
      <header className="discovery-topbar">
        <button
          type="button"
          className="discovery-topbar-btn"
          aria-label="Afficher les filtres"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal size={20} />
        </button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Lien natif vers l’accueil. */}
        <a className="discovery-brand" href="/" aria-label="PulseGay, accueil">
          {room === "pompeurs" ? (
            <>Pulse<span>Suceurs</span></>
          ) : room === "trans-trav" ? (
            <>Pulse<span>Trans et Trav</span></>
          ) : (
            <>Pulse<span>Gay/Bi</span></>
          )}
        </a>
        <div className="discovery-topbar-actions">
          {onLikes && (
            <button type="button" className="discovery-topbar-btn" aria-label="Likes" onClick={onLikes}>
              <Heart size={18} />
            </button>
          )}
          {onMessages && (
            <button type="button" className="discovery-topbar-btn" aria-label="Messages" onClick={onMessages}>
              <MessageSquare size={18} />
            </button>
          )}
          {onProfile && (
            <button type="button" className="discovery-topbar-btn" aria-label="Profil" onClick={onProfile}>
              <UserRound size={18} />
            </button>
          )}
          <button
            type="button"
            className="discovery-topbar-btn"
            aria-label={`Notifications${notifications ? `, ${notifications}` : ""}`}
            onClick={onNotifications}
          >
            <Bell size={18} />
            {notifications > 0 && <i aria-hidden="true">{notifications > 99 ? "99" : notifications}</i>}
          </button>
        </div>
      </header>

      <div className="discovery-searchbar liquid-glass liquid-glass--pill liquid-glass--dark">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          aria-label="Rechercher par pseudo ou ville"
          placeholder="Autour de moi, membres suggérés"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query ? (
          <button type="button" aria-label="Effacer" onClick={() => setQuery("")}>
            <X size={16} />
          </button>
        ) : null}
        <a className="discovery-map-link" href="/espace/carte" aria-label="Carte">
          <MapPin size={16} />
        </a>
      </div>

      {room !== "general" && (
        <div className="discovery-filter-info">
          <p>{PROFILE_ROOMS.find((entry) => entry.id === room)?.description}</p>
          <label className="consent-label">
            <input
              type="checkbox"
              checked={visibleInRoom}
              disabled={busy}
              onChange={(event) => onRoomVisibility?.(event.target.checked)}
            />
            Se connecter à ce salon
          </label>
          {!multiRooms && (
            <p className="discovery-room-rule">
              Gratuit : un seul salon thématique à la fois.
              {onUpgradeMultiRooms ? (
                <>
                  {" "}
                  <button type="button" className="discovery-room-upgrade" onClick={onUpgradeMultiRooms}>
                    Option multi-salons (payante)
                  </button>
                </>
              ) : null}
            </p>
          )}
          {multiRooms && (
            <p className="discovery-room-rule">Multi-salons actif : tu peux être visible dans plusieurs salons.</p>
          )}
        </div>
      )}

      <nav className="discovery-filters" aria-label="Filtres des membres">
        {filters.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`liquid-glass liquid-glass--pill liquid-glass--dark${activeFilter === item.id ? " active" : ""}`}
            aria-pressed={activeFilter === item.id}
            aria-disabled={!advancedFilters && (item.id === "online" || item.id === "recent")}
            title={
              !advancedFilters && (item.id === "online" || item.id === "recent")
                ? "Réservé à Essentiel et Libre"
                : undefined
            }
            onClick={() => {
              if (!advancedFilters && (item.id === "online" || item.id === "recent")) {
                setLockedFilter(true);
                return;
              }
              setLockedFilter(false);
              setFilter(item.id);
            }}
          >
            {item.label}
            {!advancedFilters && (item.id === "online" || item.id === "recent") && (
              <>
                {" "}
                <LockKeyhole size={10} aria-hidden="true" />
              </>
            )}
          </button>
        ))}
      </nav>

      {(lockedFilter || filtersOpen) && (
        <div className="discovery-filter-info" role={lockedFilter ? "status" : undefined}>
          {!advancedFilters
            ? <>Filtres En ligne / Récents : <a href="/abonnement">Essentiel ou Libre</a>.</>
            : null}
          {filtersOpen && advancedFilters ? (
            <div className="discovery-age-row">
              <label>
                Âge min
                <input
                  type="number"
                  min={18}
                  max={ageMax}
                  value={ageMin}
                  onChange={(e) => setAgeMin(Number(e.target.value) || 18)}
                />
              </label>
              <label>
                Âge max
                <input
                  type="number"
                  min={ageMin}
                  max={120}
                  value={ageMax}
                  onChange={(e) => setAgeMax(Number(e.target.value) || 120)}
                />
              </label>
            </div>
          ) : null}
        </div>
      )}

      <div className="discovery-quick">
        <button type="button" onClick={() => onApartmentChills()}>
          <CalendarDays size={14} aria-hidden="true" /> After d’After
          {apartmentChills.length ? ` · ${apartmentChills.length}` : ""}
        </button>
      </div>

      {activeFilter === "nearby" && (
        <p className="discovery-context">
          Même ville{ownCity ? ` (${ownCity})` : " — ajoute ta ville au profil"}.
        </p>
      )}

      {shown.length ? (
        <div className="discovery-grid">
          {discoverySlots(shown, advertisements).map((slot) => {
            if (slot.kind === "advertisement") {
              return <SponsoredCard key={slot.key} advertisement={slot.advertisement} />;
            }
            const member = slot.member;
            const cardPhoto = firstPhoto(member);
            const count = photoCount(member);
            return (
            <article className="discovery-card" key={slot.key}>
              <div className="discovery-card-media">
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
                    {cardPhoto.is_video && (
                      <span className="discovery-photo-video" title="Vidéo">▶</span>
                    )}
                  </div>
                ) : (
                  <div className="discovery-card-photo discovery-photo-empty">
                    <span>{member.pseudo?.[0]?.toUpperCase() || "•"}</span>
                  </div>
                )}
                {count > 1 && <span className="discovery-photo-count">{count}</span>}
                <button
                  className="discovery-open-profile"
                  type="button"
                  aria-label={`Voir le profil de ${member.pseudo}`}
                  onClick={() => setSelectedId(member.id)}
                />
                <div className="discovery-card-actions">
                  <button
                    className={`discovery-heart ${member.liked ? "liked" : ""}`}
                    type="button"
                    aria-label={
                      member.liked
                        ? `Retirer ${member.pseudo} des favoris`
                        : `Aimer ${member.pseudo}`
                    }
                    aria-pressed={Boolean(member.liked)}
                    disabled={busy}
                    onClick={() => onLike(member)}
                  >
                    <Heart size={16} fill="currentColor" />
                  </button>
                  {(() => {
                    const badge = presenceBadge(member);
                    return badge ? (
                      <span className={`discovery-now${badge.away ? " is-away" : ""}`}>{badge.text}</span>
                    ) : (
                      <span className="discovery-now-spacer" aria-hidden="true" />
                    );
                  })()}
                  {onChat ? (
                    <button
                      className={`discovery-chat${canChatWith?.(member.id) ? " ready" : ""}`}
                      type="button"
                      aria-label={`Discuter avec ${member.pseudo}`}
                      disabled={busy}
                      onClick={() => onChat(member)}
                    >
                      <MessageSquare size={15} />
                    </button>
                  ) : (
                    <span className="discovery-now-spacer" aria-hidden="true" />
                  )}
                </div>
              </div>
              <div className="discovery-card-meta">
                <p className="discovery-card-loc">
                  <MapPin size={11} aria-hidden="true" />
                  <span>
                    {member.district?.trim() ||
                      member.city ||
                      "Ville non indiquée"}
                  </span>
                  {formatDistance(member.distance) ? (
                    <span className="discovery-card-distance">
                      {" "}
                      · {formatDistance(member.distance)}
                    </span>
                  ) : null}
                </p>
                <p className="discovery-card-name">
                  <span
                    className={`discovery-status ${member.online ? "on" : member.recentlyActive ? "away" : "off"}`}
                    title={
                      member.online
                        ? "En ligne"
                        : member.recentlyActive
                          ? "Vu récemment"
                          : "Hors ligne"
                    }
                  />
                  <button type="button" onClick={() => setSelectedId(member.id)}>
                    {member.pseudo}
                  </button>
                  {member.age != null ? <em>{member.age}</em> : null}
                </p>
                <details className="discovery-card-menu">
                  <summary aria-label={`Actions pour ${member.pseudo}`}>•••</summary>
                  <div>
                    {member.bio && <p>{member.bio}</p>}
                    <button type="button" onClick={() => onReport(member.id)}>
                      Signaler
                    </button>
                    <button type="button" disabled={busy} onClick={() => onBlock(member)}>
                      Bloquer
                    </button>
                  </div>
                </details>
              </div>
            </article>
          );
          })}
        </div>
      ) : (
        <p className="app-empty">
          {real.length
            ? "Aucun profil ne correspond à ce filtre pour le moment."
            : "Aucun autre profil inscrit à afficher pour le moment."}
        </p>
      )}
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
              {heroPhotos.length ? (
                <div className="discovery-hero-gallery">
                  <div
                    className="discovery-card-photo"
                    style={{
                      backgroundImage: `url(${JSON.stringify(heroPhotos[activeHeroIdx]?.url ?? heroPhotos[0]?.url ?? "").slice(1, -1)})`,
                      ...(person.photoOffset && { backgroundSize: "200% 300%", backgroundPosition: person.photoOffset }),
                    }}
                  />
                  {heroPhotos.length > 1 && (
                    <div className="discovery-hero-thumbs">
                      {heroPhotos.map((p, i) => (
                        <button
                          key={p.url + i}
                          type="button"
                          className={`discovery-hero-thumb${i === activeHeroIdx ? " active" : ""}`}
                          title={p.is_video ? "Vidéo" : "Photo"}
                          aria-pressed={i === activeHeroIdx}
                          onClick={() => setHeroIdx(i)}
                        >
                          {p.is_video && <span className="discovery-photo-video">▶</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : person.photo ? (
                <div className="discovery-card-photo" style={{
                  backgroundImage: `url(${JSON.stringify(person.photo)})`,
                }} />
              ) : <div className="discovery-card-photo discovery-photo-empty">{person.pseudo[0]?.toUpperCase()}</div>}
              <div className="discovery-card-shade" />
              <button className="discovery-profile-close" type="button" aria-label="Fermer le profil" onClick={() => dialog.current?.close()}><X size={20} /></button>
              <div className="discovery-profile-title">
                <h2 id="discovery-profile-name">{person.pseudo}{person.age != null ? `, ${person.age} ans` : ""}</h2>
                {(person.district || person.city || formatDistance(person.distance)) && (
                  <p>
                    <MapPin size={15} aria-hidden="true" />{" "}
                    {[
                      person.district?.trim() || person.city,
                      formatDistance(person.distance),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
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
                  <ProfileSections details={person.details} />
                </>
              )}
              <div className="discovery-profile-actions">
                <button type="button" aria-pressed={Boolean(selected.liked)} disabled={busy} onClick={() => onLike(selected)}>
                  <Heart size={17} /> {selected.liked ? "Aimé" : "J’aime"}
                </button>
                <button type="button" onClick={() => { dialog.current?.close(); onReport(selected.id); }}>Signaler</button>
                <button type="button" disabled={busy} onClick={() => { dialog.current?.close(); onBlock(selected); }}>Bloquer</button>
                {onChat && (
                  <button
                    type="button"
                    className={`discovery-profile-chat${canChatWith?.(selected.id) ? " ready" : ""}`}
                    disabled={busy}
                    onClick={() => {
                      dialog.current?.close();
                      onChat(selected);
                    }}
                  >
                    <MessageSquare size={17} /> Message
                  </button>
                )}
              </div>
            </div>
          </article>
        )}
      </dialog>
    </section>
  );
}
