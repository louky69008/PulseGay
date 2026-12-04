import { ABOUT_CHOICES, ABOUT_FIELDS, aboutKeys, type ProfileAboutDraft, type PublicProfileAbout } from "../../lib/profile-about";
import "./profile-about.css";

export function ProfileAboutEditor({ value, onChange }: { value: ProfileAboutDraft; onChange: (value: ProfileAboutDraft) => void }) {
  return (
    <details className="profile-section field-full profile-about-editor">
      <summary>À propos de moi</summary>
      <p>Ces champs sont facultatifs et privés tant que tu ne coches pas « Afficher ».</p>
      <div className="profile-about-fields">
        {aboutKeys.map((key) => {
          const field = ABOUT_FIELDS[key];
          return (
            <div className="profile-about-field" key={key}>
              {key === "meetingTypes" ? (
                <fieldset>
                  <legend>{field.label}</legend>
                  {ABOUT_CHOICES.meetingTypes.map(([id, label]) => (
                    <label className="check-label" key={id}>
                      <input type="checkbox" checked={value.meetingTypes.includes(id)} onChange={(event) => {
                        onChange({ ...value, meetingTypes: event.target.checked
                          ? [...value.meetingTypes, id] : value.meetingTypes.filter((choice) => choice !== id) });
                      }} /> {label}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <label className="field">{field.label}
                  {key === "mobility" || key === "oralRole" ? (
                    <select value={value[key]} onChange={(event) => onChange({ ...value, [key]: event.target.value })}>
                      <option value="">Je préfère ne pas dire</option>
                      {ABOUT_CHOICES[key].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                  ) : key === "seeking" ? (
                    <textarea rows={2} maxLength={field.max} value={value[key]}
                      onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
                  ) : (
                    <input type="text" maxLength={field.max} value={value[key]}
                      placeholder={key === "languages" || key === "interests" ? "Séparés par des virgules" : undefined}
                      onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
                  )}
                </label>
              )}
              <label className="check-label profile-about-visibility">
                <input type="checkbox" aria-label={`Afficher : ${field.label}`} checked={value.publicFields.includes(key)} onChange={(event) => {
                  onChange({ ...value, publicFields: event.target.checked
                    ? [...value.publicFields, key] : value.publicFields.filter((fieldKey) => fieldKey !== key) });
                }} /> Afficher sur mon profil
              </label>
            </div>
          );
        })}
      </div>
    </details>
  );
}

export function ProfileAbout({ about }: { about?: PublicProfileAbout }) {
  const values = aboutKeys.flatMap((key) => {
    const value = about?.[key];
    if (!value?.length) return [];
    const text = key === "meetingTypes" && Array.isArray(value) ? ABOUT_CHOICES.meetingTypes
      .filter(([id]) => value.includes(id)).map(([, label]) => label).join(", ")
      : (key === "mobility" || key === "oralRole") ? ABOUT_CHOICES[key].find(([id]) => id === value)?.[1] : value;
    return typeof text === "string" && text.length > 0 ? [{ key, text }] : [];
  });
  return values.length ? (
    <dl className="profile-about-summary">
      {values.map(({ key, text }) => <div key={key}><dt>{ABOUT_FIELDS[key].label}</dt><dd>{text}</dd></div>)}
    </dl>
  ) : null;
}
