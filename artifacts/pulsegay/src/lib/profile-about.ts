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
