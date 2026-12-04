import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { advancedAgeRange, emptyAdvancedDiscovery, type AdvancedDiscoveryCriteria } from "../../lib/advanced-discovery";
import type { DiscoveryFilter } from "../../lib/discovery-filters";
import { GENDER_OPTIONS } from "../../lib/profile-options";
import "./advanced-discovery-search.css";

const mobilityOptions = [
  ["travels", "Se déplace"], ["receives", "Reçoit"], ["both", "Reçoit et se déplace"],
] as const;
const oralRoleOptions = [
  ["giving", "Pompeur"], ["receiving", "Pompé"], ["both", "Pompeur / Pompé"],
] as const;
const presenceOptions = [
  ["all", "Tous les statuts"], ["online", "En ligne"], ["recent", "Récents"], ["offline", "Hors ligne"],
] as const;
type SearchPresence = (typeof presenceOptions)[number][0];

export function AdvancedDiscoverySearch({ enabled, criteria, currentFilter, includeOralRole, onApply, onReset }: {
  enabled: boolean;
  criteria: AdvancedDiscoveryCriteria;
  currentFilter: DiscoveryFilter | "favorites";
  includeOralRole: boolean;
  onApply: (criteria: AdvancedDiscoveryCriteria, presence: SearchPresence | null) => void;
  onReset: () => void;
}) {
  const [draft, setDraft] = useState(criteria);
  const [presence, setPresence] = useState<SearchPresence | "">("");
  const [error, setError] = useState("");
  const change = (key: keyof AdvancedDiscoveryCriteria, value: string) =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  if (!enabled) return (
    <section className="discovery-advanced" id="discovery-advanced-search">
      <h2>Recherche avancée</h2>
      <p>La recherche simple reste disponible. <a href="/abonnement">Comparer les abonnements</a> pour utiliser les filtres avancés.</p>
    </section>
  );

  function textField(key: "pseudo" | "city" | "keyword", label: string, placeholder: string) {
    return <label>{label}<input type="search" maxLength={80} value={draft[key]} placeholder={placeholder}
      onChange={(event) => change(key, event.target.value)} /></label>;
  }
  function selectField(key: "gender" | "mobility" | "oralRole", label: string, choices: readonly (readonly [string, string])[]) {
    return <label>{label}<select value={draft[key]} onChange={(event) => change(key, event.target.value)}>
      <option value="">Tous</option>
      {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select></label>;
  }
  return (
    <section className="discovery-advanced" id="discovery-advanced-search" aria-labelledby="discovery-advanced-title">
      <h2 id="discovery-advanced-title"><SlidersHorizontal size={17} aria-hidden="true" /> Recherche avancée</h2>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!advancedAgeRange(draft.minAge, draft.maxAge)) {
          setError("Choisis un âge entre 18 et 120 ans, avec un minimum inférieur ou égal au maximum.");
          return;
        }
        setError("");
        onApply({
          ...draft, pseudo: draft.pseudo.trim(), city: draft.city.trim(), keyword: draft.keyword.trim(),
          oralRole: includeOralRole ? draft.oralRole : "",
        }, presence || null);
        setPresence("");
      }}>
        <div className="discovery-advanced-fields">
          {textField("pseudo", "Pseudo", "Ex. Milo")}
          {textField("city", "Ville", "Ex. Lyon")}
          {textField("keyword", "Mot-clé du profil", "Ex. randonnée")}
          <div className="discovery-advanced-age" role="group" aria-label="Âge des membres">
            <label>Âge min.<input type="number" min={18} max={120} inputMode="numeric" placeholder="18" value={draft.minAge}
              onChange={(event) => change("minAge", event.target.value)} /></label>
            <label>Âge max.<input type="number" min={18} max={120} inputMode="numeric" placeholder="120" value={draft.maxAge}
              onChange={(event) => change("maxAge", event.target.value)} /></label>
          </div>
          <label>Statut<select value={presence} onChange={(event) => setPresence(event.target.value as SearchPresence | "")}>
            <option value="">Conserver le filtre actuel{currentFilter === "all" ? " (tous les statuts)" : ""}</option>
            {presenceOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          {selectField("gender", "Genre affiché", GENDER_OPTIONS.filter(({ value }) => value !== "prive").map(({ value, label }) => [value, label]))}
          {selectField("mobility", "Mobilité", mobilityOptions)}
          {includeOralRole && selectField("oralRole", "Préférence dans le salon", oralRoleOptions)}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="discovery-advanced-actions">
          <button type="button" onClick={() => {
            setDraft(emptyAdvancedDiscovery);
            setPresence("");
            setError("");
            onReset();
          }}>Réinitialiser</button>
          <button className="discovery-advanced-submit" type="submit">Rechercher</button>
        </div>
      </form>
    </section>
  );
}
