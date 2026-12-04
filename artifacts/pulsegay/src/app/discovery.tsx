"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarDays,
  Heart,
  MapPin,
  Search,
  SlidersHorizontal,
  LockKeyhole,
  X,
} from "lucide-react";
import { HEALTH_OPTIONS, IDENTITY_OPTIONS } from "../lib/profile-options";
import { socialHref } from "../lib/social-links";
import { ProfileSections, type PublicProfileDetails } from "./profile-sections";
type ProfilePhoto = { id: string; url: string; content_type: string; is_video: boolean };
import { discoverySlots, type Advertisement } from "../lib/advertisements";
import { SponsoredCard } from "./components/sponsored-card";
import { RoomNavigation } from "./components/room-navigation";
import { PROFILE_ROOMS, type ProfileRoom } from "../lib/rooms";
import { filterDiscoveryMembers, type DiscoveryFilter } from "../lib/discovery-filters";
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
  onRoomChange,
  visibleInRoom = false,
  onRoomVisibility,
  ownId,
  ownCity,
  busy,
  preview,
  apartmentChills,
  onApartmentChills,
  notifications,
  onNotifications,
  onLike,
  onReport,
  onBlock,
}: {
  members: DiscoveryMember[];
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
  apartmentChills: { id: string; title: string; city: string; date: string }[];
  onApartmentChills: (title?: string) => void;
  notifications: number;
  onNotifications: () => void;
  onLike: (member: DiscoveryMember) => void;
  onReport: (id: string) => void;
  onBlock: (member: DiscoveryMember) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [searchOpen, setSearchOpen] = useState(false);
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

  return (
    <section className="discovery" aria-label="Découvrir des membres">
      <div className="discovery-toolbar">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native link avoids a Vinext navigation issue observed in this app. */}
        <a className="discovery-logo" href="/" aria-label="PulseGay, accueil">
          <Heart size={31} fill="currentColor" strokeWidth={1} />
          <span aria-hidden="true">✦</span>
        </a>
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
            aria-label="Afficher les filtres"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal />
          </button>
        </div>
      </div>
      {onRoomChange && <RoomNavigation room={room} onChange={onRoomChange} />}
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
      <nav className="discovery-filters" aria-label="Filtres des membres">
        {filters.map((item) => (
          <button
            type="button"
            key={item.id}
            className={activeFilter === item.id ? "active" : ""}
            aria-pressed={activeFilter === item.id}
            aria-disabled={!advancedFilters && (item.id === "online" || item.id === "recent")}
            title={!advancedFilters && (item.id === "online" || item.id === "recent") ? "Réservé à Essentiel et Libre" : undefined}
            onClick={() => {
              if (!advancedFilters && (item.id === "online" || item.id === "recent")) { setLockedFilter(true); return; }
              setLockedFilter(false); setFilter(item.id);
            }}
          >
            {item.label}{!advancedFilters && (item.id === "online" || item.id === "recent") && <> <LockKeyhole size={10} aria-hidden="true" /></>}
          </button>
        ))}
      </nav>
      {!advancedFilters && <p className="discovery-filter-info" role={lockedFilter ? "status" : undefined}>
        Gratuit : jusqu’à 50 profils, actifs puis connexions récentes, actualisés automatiquement.
        {" "}<a href="/abonnement">Essentiel ou Libre débloquent les filtres En ligne, Connexion récente et Âge.</a>
      </p>}
      {filtersOpen && (
        <div className="discovery-filter-info">
          {activeFilter === "nearby"
            ? "À proximité affiche les membres de ta ville."
            : activeFilter === "new"
              ? "Nouveaux affiche les profils créés ces 30 derniers jours."
              : activeFilter === "online"
                ? "En ligne indique une activité au cours des 15 dernières minutes, pas une connexion permanente."
                : activeFilter === "recent"
                  ? "Récents affiche les profils dont l’activité visible date de moins de 24 heures."
                  : "Choisis un filtre ou recherche un pseudo et une ville."}
          <div style={{ marginTop: "0.75rem", display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              Âge min
              <input type="number" min={18} max={ageMax} disabled={!advancedFilters} value={advancedFilters ? ageMin : 18} onChange={(e) => setAgeMin(Number(e.target.value) || 18)} style={{ width: 60 }} />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              Âge max
              <input type="number" min={ageMin} max={120} disabled={!advancedFilters} value={advancedFilters ? ageMax : 120} onChange={(e) => setAgeMax(Number(e.target.value) || 120)} style={{ width: 60 }} />
            </label>
          </div>
        </div>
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
              <button
                className="discovery-open-profile"
                type="button"
                aria-label={`Voir le profil de ${member.pseudo}`}
                onClick={() => setSelectedId(member.id)}
              />
              <div className="discovery-card-copy">
                <strong>
                  {member.pseudo}{member.age != null ? `, ${member.age}` : ""}{" "}
                  {member.online && (
                    <span
                      className="discovery-online"
                      title="Actif récemment"
                    />
                  )}
                </strong>
                <small>
                  <MapPin size={12} aria-hidden="true" />
                  <span>{member.city || "Ville non indiquée"}</span>
                </small>
              </div>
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
                <Heart size={20} fill="currentColor" />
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
                {person.city && <p><MapPin size={15} aria-hidden="true" /> {person.city}</p>}
                {person.distance != null && <p>À {person.distance} km</p>}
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
              </div>
            </div>
          </article>
        )}
      </dialog>
    </section>
  );
}
