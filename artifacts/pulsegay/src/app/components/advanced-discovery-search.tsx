import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { advancedAgeRange, emptyAdvancedDiscovery, type AdvancedDiscoveryCriteria } from "../../lib/advanced-discovery";
import type { DiscoveryFilter } from "../../lib/discovery-filters";
import { GENDER_OPTIONS } from "../../lib/profile-options";
import type { ProfileRoom } from "../../lib/rooms";
import "./advanced-discovery-search.css";

const mobilityOptions = [["travels", "Se déplace"], ["receives", "Reçoit"]] as const;
const oralRoleOptions = [["giving", "Pompeur"], ["receiving", "Pompé"], ["both", "Pompeur / Pompé"]] as const;
const presenceOptions = [
  ["active", "Membres suggérés"], ["online", "En ligne actuellement"], ["recent", "En ligne récemment"],
  ["all", "Tous les membres"], ["offline", "Hors ligne"],
] as const;
type SearchPresence = (typeof presenceOptions)[number][0];
type Choice = readonly [string, string];

export function AdvancedDiscoverySearch({ enabled, criteria, currentFilter, room, preview, onClose, onApply, onReset }: {
  enabled: boolean;
  criteria: AdvancedDiscoveryCriteria;
  currentFilter: DiscoveryFilter | "favorites";
  room: ProfileRoom;
  preview: boolean;
  onClose: () => void;
  onApply: (criteria: AdvancedDiscoveryCriteria, presence: SearchPresence | null) => void;
  onReset: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(criteria);
  const [presence, setPresence] = useState<SearchPresence | "">("");
  const [error, setError] = useState("");
  useEffect(() => {
    const node = panel.current;
    if (node && !node.open) node.showModal();
  }, []);
  const genders: Choice[] = GENDER_OPTIONS.filter(({ value }) => value !== "prive" && value !== "femme")
    .map(({ value, label }) => [value, label]);
  if (preview) genders.push(["travesti", "Travesti"]);
  const close = () => { panel.current?.close(); onClose(); };
  const change = (key: keyof AdvancedDiscoveryCriteria, value: string) =>
    setDraft((previous) => ({ ...previous, [key]: value }));
  function textField(key: "pseudo" | "city" | "keyword", label: string, placeholder: string) {
    return <label>{label}<input type="search" maxLength={80} value={draft[key]} placeholder={placeholder}
      onChange={(event) => change(key, event.target.value)} /></label>;
  }
  function choices(key: "gender" | "mobility" | "oralRole", label: string, options: readonly Choice[]) {
    const selected = draft[key].split(",").filter(Boolean);
    return <fieldset className="discovery-advanced-choice"><legend>{label}</legend>
      <div>{options.map(([value, name]) =>
        <label key={value}><input type="checkbox" checked={selected.includes(value)} onChange={(event) =>
          change(key, (event.target.checked ? [...selected, value] : selected.filter((item) => item !== value)).join(","))} />{name}</label>
      )}</div>
    </fieldset>;
  }
  return (
    <dialog ref={panel} className="discovery-advanced" data-room={room} id="discovery-advanced-search"
      aria-labelledby="discovery-advanced-title" onClose={onClose} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}>
      <div className="discovery-advanced-content">
        <header><h2 id="discovery-advanced-title">{room === "general" ? "Effectuer une recherche" : "Rechercher des membres"}</h2>
          <button type="button" className="discovery-advanced-close" onClick={close} aria-label="Fermer la recherche"><X size={17} aria-hidden="true" /></button>
        </header>
        {!enabled ? <p>La recherche simple reste disponible. <a href="/abonnement">Comparer les abonnements</a> pour utiliser les filtres avancés.</p> :
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!advancedAgeRange(draft.minAge, draft.maxAge)) {
              setError("Choisis un âge entre 18 et 120 ans, avec un minimum inférieur ou égal au maximum.");
              return;
            }
            onApply({ ...draft, pseudo: draft.pseudo.trim(), city: draft.city.trim(), keyword: draft.keyword.trim() }, presence || null);
            close();
          }}>
            <div className="discovery-advanced-fields">
              {room === "general" && textField("pseudo", "Pseudo", "Ex. Milo")}
              {textField("city", "Ville", "Ex. Lyon")}
              <fieldset className="discovery-advanced-choice"><legend>Âge des membres</legend>
                <div className="discovery-advanced-age">
                  <label>Minimum<input type="number" min={18} max={120} inputMode="numeric" placeholder="18" value={draft.minAge}
                    onChange={(event) => change("minAge", event.target.value)} /></label>
                  <label>Maximum<input type="number" min={18} max={120} inputMode="numeric" placeholder="120" value={draft.maxAge}
                    onChange={(event) => change("maxAge", event.target.value)} /></label>
                </div>
              </fieldset>
              {room === "pompeurs"
                ? choices("oralRole", "Je cherche", oralRoleOptions)
                : choices("gender", room === "general" ? "Genre affiché" : "Je cherche", genders)}
              {room === "trans-trav" && choices("mobility", "Mobilité", mobilityOptions)}
              <label>Statut<select value={presence} onChange={(event) => setPresence(event.target.value as SearchPresence | "")}>
                <option value="">Conserver le filtre actuel{currentFilter === "all" ? " (tous les statuts)" : ""}</option>
                {presenceOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select></label>
              <div className="discovery-advanced-text-row">
                {textField("keyword", "Mot clé", "Ex. randonnée")}
                {room !== "general" && textField("pseudo", "Pseudo", "Ex. Milo")}
              </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="discovery-advanced-actions">
              <button type="button" onClick={() => {
                setDraft(emptyAdvancedDiscovery);
                setPresence("");
                setError("");
                onReset();
              }}>Réinitialiser</button>
              <button className="discovery-advanced-submit" type="submit">{room === "general" ? "Valider" : "Rechercher"}</button>
            </div>
          </form>}
      </div>
    </dialog>
  );
}
