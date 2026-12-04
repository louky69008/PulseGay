"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SponsoredCard } from "../../components/sponsored-card";
import { publicAdvertisement, type AdvertisementRow } from "../../../lib/advertisements";
import "./campaign-manager.css";

type Campaign = AdvertisementRow & { image: string | null };
const blank = { id: "", advertiser: "", title: "", description: "", destination: "", starts_at: "", ends_at: "", active: false };
const iso = (value: string) => value ? new Date(value).toISOString() : null;
const localDate = (value: string | null) => value ? new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";

export function CampaignManager() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/advertisements", { cache: "no-store" });
    const result = await response.json() as { error?: string; advertisements: Campaign[] };
    if (!response.ok) throw new Error(result.error ?? "Chargement impossible.");
    setCampaigns(result.advertisements);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void load().catch(() => setError("Impossible de charger les campagnes.")), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/advertisements", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, active: file.current?.files?.length ? false : form.active, action: "save", id: form.id || undefined, starts_at: iso(form.starts_at), ends_at: iso(form.ends_at) }) });
      const result = await response.json() as { error?: string; id: string };
      if (!response.ok) throw new Error(result.error ?? "Enregistrement impossible.");
      setForm((previous) => ({ ...previous, id: result.id }));
      const image = file.current?.files?.[0];
      if (image) {
        const uploaded = await fetch(`/api/admin/advertisements/image?id=${encodeURIComponent(result.id)}`, { method: "POST", headers: { "content-type": image.type }, body: image });
        if (!uploaded.ok) { const data = await uploaded.json() as { error?: string }; throw new Error(`Textes enregistrés, visuel refusé : ${data.error}`); }
        if (file.current) file.current.value = "";
        if (form.active) {
          const activation = await fetch("/api/admin/advertisements", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "toggle", id: result.id, active: true }) });
          if (!activation.ok) throw new Error("Visuel enregistré mais activation refusée.");
        }
      }
      await load(); setMessage(form.active ? "Campagne enregistrée. Diffusion sous réserve des dates." : "Brouillon enregistré, non diffusé.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  async function toggle(campaign: Campaign) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/advertisements", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "toggle", id: campaign.id, active: !campaign.active }) });
      if (!response.ok) throw new Error("Modification refusée.");
      await load(); setMessage(campaign.active ? "Campagne suspendue." : "Campagne activée (sous réserve de ses dates).");
    } catch { setError("Impossible de modifier la diffusion."); } finally { setBusy(false); }
  }

  return <div className="campaign-manager">
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <form className="form-grid" onSubmit={save}>
      <h2>{form.id ? "Modifier une campagne" : "Nouvelle campagne"}</h2>
      <label>Entreprise / annonceur<input required minLength={2} maxLength={70} value={form.advertiser} onChange={(e) => setForm({ ...form, advertiser: e.target.value })} /></label>
      <label>Titre<input required minLength={3} maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label>Description<textarea required minLength={5} maxLength={180} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <label>Site de l’entreprise (HTTPS)<input type="url" required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="https://…" /></label>
      <label>Début de diffusion (facultatif)<input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></label>
      <label>Fin de diffusion (facultative)<input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></label>
      <label>Visuel (facultatif)<input ref={file} type="file" accept="image/webp" /></label>
      <small>WebP sans métadonnées, maximum 300 Ko et 1024 px. Sans image, un visuel graphique est utilisé. Fournir uniquement des créations dont vous possédez les droits.</small>
      <label className="consent-label"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Autoriser la diffusion (sinon brouillon)</label>
      <div className="hero-actions"><button className="button button-gradient" disabled={busy} type="submit">{busy ? "Enregistrement…" : "Enregistrer la campagne"}</button><button className="button button-outline" type="button" onClick={() => { setForm(blank); if (file.current) file.current.value = ""; }}>Nouvelle campagne</button></div>
    </form>

    <h2>Campagnes enregistrées</h2>
    {!campaigns.length && <p>Aucune campagne commerciale. Seul l’emplacement « Votre entreprise ici » peut être affiché.</p>}
    <div className="campaign-list">{campaigns.map((campaign) => {
      const ad = publicAdvertisement(campaign);
      return <section className="campaign-item" key={campaign.id}>
        {ad && <div className="campaign-preview"><SponsoredCard advertisement={ad} /></div>}
        <div><h3>{campaign.advertiser}</h3><p>{campaign.active ? "Activée" : "Brouillon / suspendue"}</p>
          <p>Du {campaign.starts_at ? new Date(campaign.starts_at).toLocaleString("fr-FR") : "maintenant"} au {campaign.ends_at ? new Date(campaign.ends_at).toLocaleString("fr-FR") : "sans date de fin"}</p>
          <button type="button" className="simple-button" onClick={() => { setForm({ ...campaign, active: Boolean(campaign.active), starts_at: localDate(campaign.starts_at), ends_at: localDate(campaign.ends_at) }); if (file.current) file.current.value = ""; window.scrollTo({ top: 0, behavior: "smooth" }); }}>Modifier</button>{" "}
          <button type="button" className="simple-button" disabled={busy} onClick={() => void toggle(campaign)}>{campaign.active ? "Suspendre" : "Activer"}</button>
        </div></section>;
    })}</div>
    <p>Aucun tarif, prélèvement ou contrat annonceur automatique. Les accords de diffusion et la facturation restent à organiser avant commercialisation.</p>
  </div>;
}
