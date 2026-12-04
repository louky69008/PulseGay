import type { CSSProperties } from "react";
import { ArrowLeft, CalendarDays, Heart, MapPin } from "lucide-react";
import { RedirectTo, signInPath, usePageMeta, useSearchParams } from "@/lib/navigation";
import { exampleAccess, usePageContext } from "@/lib/page-context";
import "./exemples.css";


const path = "/espace/exemples";
const views = [
  { id: "decouvrir", label: "Découvrir" },
  { id: "matchs", label: "Matchs" },
  { id: "messages", label: "Messages" },
  { id: "chills", label: "Chills" },
] as const;

const profiles = [
  {
    id: "milo",
    name: "Milo",
    age: 28,
    km: 2,
    bio: "J’aime les balades en fin de journée et les cafés en terrasse.",
  },
  {
    id: "sacha",
    name: "Sacha",
    age: 31,
    km: 4,
    bio: "Partant pour une expo, un concert ou une soirée jeux.",
  },
  {
    id: "elias",
    name: "Élias",
    age: 27,
    km: 6,
    bio: "Je découvre la ville à vélo et je cherche de nouvelles sorties.",
  },
  {
    id: "remi",
    name: "Rémi",
    age: 33,
    km: 8,
    bio: "Cinéma, cuisine et discussions qui durent plus longtemps que prévu.",
  },
  {
    id: "noe",
    name: "Noé",
    age: 29,
    km: 10,
    bio: "Toujours partant pour un brunch ou une promenade au parc.",
  },
  {
    id: "ilyes",
    name: "Ilyes",
    age: 30,
    km: 12,
    bio: "J’aime la photo de rue et les petites salles de concert.",
  },
] as const;

const exchanges = [
  {
    profile: 0,
    text: "Salut ! Ça te dit un café ce week-end ?",
    time: "18 h 42",
  },
  { profile: 1, text: "Tu as vu la nouvelle expo ?", time: "16 h 10" },
  { profile: 3, text: "On se retrouve pour la soirée jeux ?", time: "Hier" },
];

const chills = [
  {
    name: "Café en terrasse",
    time: "Vendredi · 19 h",
    place: "Lyon",
    category: "Sortie",
  },
  {
    name: "Soirée jeux de société",
    time: "Samedi · 20 h",
    place: "Lille",
    category: "Soirée",
  },
  {
    name: "Balade au parc",
    time: "Dimanche · 15 h",
    place: "Bordeaux",
    category: "Rassemblement",
  },
];

function portraitStyle(index: number): CSSProperties {
  return {
    backgroundPosition: `${(index % 2) * 100}% ${Math.floor(index / 2) * 50}%`,
  };
}

export default function Exemples() {
  usePageMeta("Exemples · PulseGay", true);
  const params = useSearchParams();
  const context = usePageContext();
  if (context.isPending) return null;
  if (context.isError)
    throw new Error("Les exemples sont momentanément indisponibles.");
  const access = exampleAccess(context.data);
  if (access === 401) return <RedirectTo href={signInPath(path)} />;
  if (access === 403) return <RedirectTo href="/espace?onglet=decouvrir" />;
  if (access === 503)
    throw new Error("Les exemples sont momentanément indisponibles.");

  const vue = params.get("vue") ?? undefined;
  const profil = params.get("profil") ?? undefined;
  const view = views.find(({ id }) => id === vue) ?? views[0];
  const profileIndex = profiles.findIndex(({ id }) => id === profil);
  const selected = view.id === "decouvrir" ? profiles[profileIndex] : undefined;

  return (
    <main className="pulse-examples">
      <a className="example-back" href="/espace?onglet=decouvrir">
        <ArrowLeft size={17} aria-hidden="true" /> Retour à Découvrir
      </a>
      <h1>Exemples PulseGay</h1>
      <p className="example-note">
        Les portraits sont générés. Les profils, distances, messages et sorties
        sont fictifs.
      </p>

      <nav className="example-nav" aria-label="Écrans d’exemple">
        {views.map(({ id, label }) => (
          <a
            key={id}
            href={`${path}?vue=${id}`}
            aria-current={id === view.id ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      {selected ? (
        <article className="example-profile">
          <a href={path} className="example-back">
            <ArrowLeft size={17} aria-hidden="true" /> Retour à la grille
          </a>
          <div
            className="example-portrait example-profile-photo"
            style={portraitStyle(profileIndex)}
            aria-hidden="true"
          />
          <h2>
            {selected.name}, {selected.age} ans
          </h2>
          <p className="example-location">
            <MapPin size={15} aria-hidden="true" /> À {selected.km} km
          </p>
          <p>{selected.bio}</p>
        </article>
      ) : view.id === "decouvrir" ? (
        <div className="example-grid">
          {profiles.map((profile, index) => (
            <a
              key={profile.id}
              className="example-card"
              href={`${path}?profil=${profile.id}`}
            >
              <span
                className="example-portrait"
                style={portraitStyle(index)}
                aria-hidden="true"
              />
              <span className="example-card-caption">
                <strong>
                  {profile.name}, {profile.age} ans
                </strong>
                <span>
                  <MapPin size={13} aria-hidden="true" /> À {profile.km} km
                </span>
              </span>
              <span className="example-card-heart" aria-hidden="true">
                <Heart size={16} />
              </span>
            </a>
          ))}
        </div>
      ) : view.id === "matchs" ? (
        <section className="example-panel">
          <h2>Tu as matché</h2>
          <div className="example-match-list">
            {exchanges.map(({ profile }) => (
              <a key={profile} href={`${path}?profil=${profiles[profile].id}`}>
                <span
                  className="example-portrait example-avatar"
                  style={portraitStyle(profile)}
                  aria-hidden="true"
                />
                <strong>{profiles[profile].name}</strong>
              </a>
            ))}
          </div>
        </section>
      ) : view.id === "messages" ? (
        <section className="example-panel">
          <h2>Messages</h2>
          <ul className="example-list">
            {exchanges.map(({ profile, text, time }) => (
              <li key={profile}>
                <span
                  className="example-portrait example-avatar"
                  style={portraitStyle(profile)}
                  aria-hidden="true"
                />
                <div>
                  <strong>{profiles[profile].name}</strong>
                  <p>{text}</p>
                </div>
                <small>{time}</small>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="example-panel">
          <h2>After d’After à venir</h2>
          <ul className="example-list">
            {chills.map(({ name, time, place, category }) => (
              <li key={name}>
                <span className="example-event-icon">
                  <CalendarDays size={20} aria-hidden="true" />
                </span>
                <div>
                  <strong>{name}</strong>
                  <p>
                    {time} · {place}
                  </p>
                </div>
                <small>{category}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
