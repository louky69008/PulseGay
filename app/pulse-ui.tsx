"use client";

import { Home, Search, Heart, MessageSquare, UserRound } from "lucide-react";
import type { Data, Tab } from "./pulse-types";

export const tabs: [Tab, string][] = [
  ["discover", "After d’After"],
  ["requests", "Mes annonces"],
  ["messages", "Messages"],
  ["members", "Profils & salons"],
  ["likes", "Likes"],
  ["profile", "Profil"],
  ["notifications", "Notifications"],
];
export const mobileTabs = [
  ["discover", "After d’After", Home],
  ["members", "Profils & salons", Search],
  ["likes", "Likes", Heart],
  ["messages", "Messages", MessageSquare],
  ["profile", "Profil", UserRound],
] as const;
export const empty: Data = {
  account: null,
  chills: [],
  applications: [],
  members: [],
  notifications: [],
  matches: [],
};
export const categories = [
  { value: "sortie", label: "Sortie" },
  { value: "soiree", label: "Soirée en appartement" },
  { value: "rassemblement", label: "Rassemblement" },
];
export const predefinedPhrases = [
  "Salut !",
  "On se retrouve où ?",
  "Tu es libre ce soir ?",
  "Merci !",
  "À bientôt !",
] as const;
export const PROFILE_TAGS = [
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
export const categoryLabel = (value: string) =>
  categories.find((c) => c.value === value)?.label ?? value;
export function formatDate(value: string, timeZone: string = "Europe/Paris") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}
export function gifUrl(metadata?: string | null) {
  if (!metadata) return null;
  try {
    const parsed = JSON.parse(metadata) as { url?: string };
    return typeof parsed.url === "string" ? parsed.url : null;
  } catch {
    return null;
  }
}
export function CheckGrid({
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
export function MemberAvatar({
  person,
}: {
  person: { pseudo: string; photo?: string | null; photoOffset?: string; online?: boolean };
}) {
  return (
    <span
      className="match-avatar"
      aria-hidden="true"
      style={
        person.photoOffset && person.photo
          ? {
              backgroundImage: `url("${person.photo}")`,
              backgroundSize: "200% 300%",
              backgroundPosition: person.photoOffset,
            }
          : undefined
      }
    >
      {person.photo && !person.photoOffset ? (
        // eslint-disable-next-line @next/next/no-img-element -- User portrait is served from the same origin.
        <img src={person.photo} alt="" />
      ) : person.photoOffset ? null : (
        person.pseudo.slice(0, 2).toLocaleUpperCase("fr")
      )}
      {person.online && <span className="match-online" />}
    </span>
  );
}
export function ageAllowed(birthdate: string) {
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
