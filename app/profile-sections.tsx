import { GENDER_OPTIONS } from "../lib/profile-options";

export type PublicProfileDetails = {
  gender?: string;
  genderMore?: string[];
  chatOrder?: string;
  nsfw?: string;
  showBody?: boolean;
  body?: {
    height: string;
    weight: string;
    morphology: string;
    position: string;
    ethnicity: string;
    relationship: string;
  } | null;
  tribes?: string[];
  interestedTribes?: string[];
  lookingFor?: string[];
  meetingPlaces?: string[];
  health?: {
    hivStatus: string;
    lastTest: string;
    protection: string[];
  } | null;
  travel?: { city: string; postal: string; start: string; end: string }[];
  music?: { spotify: string; appleMusic: string; soundcloud: string } | null;
};

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Chips({ label, values }: { label: string; values?: string[] }) {
  if (!values || values.length === 0) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span className="profile-chip-list">
          {values.map((value) => (
            <span className="profile-chip" key={value}>{value}</span>
          ))}
        </span>
      </dd>
    </div>
  );
}

export function ProfileSections({ details }: { details?: PublicProfileDetails | null }) {
  if (!details) return null;
  const gender =
    GENDER_OPTIONS.find((option) => option.value === details.gender)?.label ?? "";
  const body = details.body;
  const health = details.health;
  const music = details.music;
  const bodyLine = body
    ? [
        body.height ? `${body.height} cm` : "",
        body.weight ? `${body.weight} kg` : "",
        body.morphology,
        body.position ? `Position ${body.position}` : "",
        body.ethnicity,
        body.relationship,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const testDate =
    health?.lastTest && /^\d{4}-\d{2}-\d{2}$/.test(health.lastTest)
      ? new Date(`${health.lastTest}T12:00:00`).toLocaleDateString("fr-FR")
      : health?.lastTest;
  return (
    <dl className="profile-sections">
      <Row label="Genre" value={gender} />
      <Chips label="Précisions" values={details.genderMore} />
      <Row label="Corps" value={bodyLine} />
      <Chips label="Mes tribus" values={details.tribes} />
      <Chips label="Tribus qui m’intéressent" values={details.interestedTribes} />
      <Chips label="Ce que je cherche" values={details.lookingFor} />
      <Chips label="Où se retrouver" values={details.meetingPlaces} />
      {details.travel && details.travel.length > 0 && (
        <div>
          <dt>Voyages</dt>
          <dd>
            {details.travel.map((trip) => (
              <span className="profile-trip" key={`${trip.city}-${trip.start}`}>
                {trip.city}
                {trip.postal ? ` (${trip.postal})` : ""}
                {trip.start && trip.end ? ` · du ${trip.start} au ${trip.end}` : ""}
              </span>
            ))}
          </dd>
        </div>
      )}
      {health && (
        <>
          <Row label="Statut VIH" value={health.hivStatus} />
          <Row label="Dernier test" value={testDate} />
          <Chips label="Protection" values={health.protection} />
        </>
      )}
      <Row label="Affiche en premier" value={details.chatOrder} />
      <Row label="Images NSFW" value={details.nsfw} />
      {music && (music.spotify || music.appleMusic || music.soundcloud) && (
        <div>
          <dt>Musique</dt>
          <dd>
            {music.spotify && <span className="profile-trip">Spotify · {music.spotify}</span>}
            {music.appleMusic && <span className="profile-trip">Apple Music · {music.appleMusic}</span>}
            {music.soundcloud && <span className="profile-trip">SoundCloud · {music.soundcloud}</span>}
          </dd>
        </div>
      )}
    </dl>
  );
}
