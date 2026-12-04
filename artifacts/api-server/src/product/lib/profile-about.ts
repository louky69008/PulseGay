export const ABOUT_FIELDS = {
  tagline: { label: "Accroche", max: 100 },
  languages: { label: "Langues parlées", max: 120 },
  interests: { label: "Centres d’intérêt", max: 160 },
  pronouns: { label: "Pronoms", max: 30 },
  meetingTypes: { label: "Type de rencontre", max: 4 },
  seeking: { label: "Ce que je recherche", max: 350 },
  availability: { label: "Disponibilités habituelles", max: 130 },
  mobility: { label: "Préférences de déplacement", max: 16 },
  oralRole: { label: "Préférence dans le salon Les suceurs", max: 16 },
} as const;

export const ABOUT_CHOICES = {
  meetingTypes: [["talk", "Discussion"], ["friendship", "Amitié"], ["date", "Rencontre"], ["relationship", "Relation"]],
  mobility: [["receives", "Reçoit"], ["travels", "Se déplace"], ["both", "Reçoit et se déplace"]],
  oralRole: [["giving", "Pompeur"], ["receiving", "Pompé"], ["both", "Pompeur / Pompé"]],
} as const;

export type AboutField = keyof typeof ABOUT_FIELDS;
export type ProfileAboutValues = Record<Exclude<AboutField, "meetingTypes">, string> & { meetingTypes: string[] };
export type ProfileAboutDraft = ProfileAboutValues & { publicFields: AboutField[] };
export type PublicProfileAbout = Partial<ProfileAboutValues>;
export const aboutKeys = Object.keys(ABOUT_FIELDS) as AboutField[];

export const emptyProfileAbout = (): ProfileAboutDraft => ({
  tagline: "", languages: "", interests: "", pronouns: "", meetingTypes: [],
  seeking: "", availability: "", mobility: "", oralRole: "", publicFields: [],
});

const columns: Record<AboutField, string> = {
  tagline: "tagline", languages: "languages", interests: "interests",
  pronouns: "pronouns", meetingTypes: "meeting_types", seeking: "seeking",
  availability: "availability", mobility: "mobility", oralRole: "oral_role",
};
const columnList = [...aboutKeys.map((key) => columns[key]), "public_fields"];
export const aboutDataColumns = columnList.join(",");
export const profileAboutUpsert = `INSERT INTO member_profile_details(member_id,${aboutDataColumns})
  SELECT ?,${columnList.map(() => "?").join(",")}
  WHERE EXISTS (SELECT 1 FROM members WHERE id=? AND lower(pseudo)=lower(?))
  ON CONFLICT(member_id) DO UPDATE SET ${columnList.map((column) => `${column}=excluded.${column}`).join(",")}`;

const isAboutField = (key: unknown): key is AboutField => aboutKeys.some((field) => field === key);
const hasChoice = (key: keyof typeof ABOUT_CHOICES, value: unknown) =>
  ABOUT_CHOICES[key].some(([id]) => id === value);

function fromArray(value: unknown): string[] {
  try {
    const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function readProfileDetails(row: Record<string, unknown> | null): ProfileAboutDraft {
  const draft = emptyProfileAbout();
  if (!row) return draft;
  draft.publicFields = fromArray(row.public_fields).filter(isAboutField);
  for (const key of aboutKeys) {
    const value = row[columns[key]];
    if (key === "meetingTypes") draft.meetingTypes = fromArray(value).filter((entry) => hasChoice(key, entry));
    else if (key === "languages" || key === "interests") draft[key] = fromArray(value).join(", ");
    else if (typeof value === "string") draft[key] = value;
  }
  return draft;
}

export function publicProfileDetails(draft: ProfileAboutDraft): PublicProfileAbout {
  return Object.fromEntries(draft.publicFields.filter((key) => draft[key].length > 0).map((key) => [key, draft[key]]));
}

export function validateProfileAbout(raw: unknown): string[] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const draft = raw as Record<string, unknown>;
  if (!Array.isArray(draft.publicFields) || draft.publicFields.length > aboutKeys.length ||
      !draft.publicFields.every(isAboutField)) return null;
  const entries: string[] = [];
  for (const key of aboutKeys) {
    const value = draft[key];
    if (key === "meetingTypes") {
      if (!Array.isArray(value) || value.length > ABOUT_FIELDS[key].max ||
          !value.every((option) => hasChoice(key, option))) return null;
      entries.push(JSON.stringify([...new Set(value)]));
      continue;
    }
    if (typeof value !== "string" || value.trim().length > ABOUT_FIELDS[key].max) return null;
    const clean = value.trim();
    if (clean && (key === "mobility" || key === "oralRole") && !hasChoice(key, clean)) return null;
    if (key === "languages" || key === "interests") {
      const parsed = [...new Set(clean.split(",").map((part) => part.trim()).filter(Boolean))];
      if (parsed.join(", ").length > ABOUT_FIELDS[key].max) return null;
      entries.push(JSON.stringify(parsed));
    } else entries.push(clean);
  }
  entries.push(JSON.stringify([...new Set(draft.publicFields)]));
  return entries;
}
