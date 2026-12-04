"use client";

import { ExternalLink, LocateFixed, MapPin, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import "leaflet/dist/leaflet.css";
import "./conversation-location.css";

export type ChatPoint = { lat: number; lng: number; precision?: "exact"; address?: string };

const approximate = (lat: number, lng: number): ChatPoint => ({
  lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100,
});
const demoPoint = approximate(45.75, 4.85);
function valid(lat: unknown, lng: unknown): lat is number {
  return typeof lat === "number" && typeof lng === "number"
    && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function ChatLocationMap({ point, select }: { point: ChatPoint | null; select: (point: ChatPoint) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<{ api: typeof import("leaflet"); map: import("leaflet").Map } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let map: import("leaflet").Map | undefined;
    void import("leaflet").then((api) => {
      if (!active || !box.current) return;
      map = api.map(box.current, { maxZoom: 13, scrollWheelZoom: false });
      map.setView([46.6, 2.45], 5);
      map.attributionControl.setPrefix(false);
      api.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        referrerPolicy: "strict-origin-when-cross-origin",
        maxZoom: 13,
      }).on("tileerror", () => { if (active) setFailed(true); }).on("tileload", () => { if (active) setFailed(false); }).addTo(map);
      setEngine({ api, map });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; map?.remove(); };
  }, []);
  useEffect(() => {
    if (!engine) return;
    const { api, map } = engine;
    const click = ({ latlng }: import("leaflet").LeafletMouseEvent) => {
      if (valid(latlng.lat, latlng.lng)) select(approximate(latlng.lat, latlng.lng));
    };
    map.on("click", click);
    const marker = point ? api.circleMarker([point.lat, point.lng], {
      fillColor: "#7c2dba", fillOpacity: 1, color: "#fff", radius: 9, weight: 3,
    }).addTo(map) : null;
    if (point) map.setView([point.lat, point.lng], Math.max(12, map.getZoom()));
    return () => { map.off("click", click); marker?.remove(); };
  }, [engine, point, select]);
  return <div className="conversation-location-mapbox">
    <div ref={box} className="conversation-location-map" aria-label="Carte pour choisir la position à partager" />
    {failed && <p role="status">Le fond de carte ne charge pas. Le point sélectionné reste disponible.</p>}
  </div>;
}

export function ConversationLocation({ preview, onClose, onSend }: {
  preview: boolean; onClose: () => void; onSend: (point: ChatPoint) => Promise<boolean>;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const sequence = useRef(0);
  const mounted = useRef(false);
  const lookup = useRef<AbortController | null>(null);
  const [point, setPoint] = useState<ChatPoint | null>(null);
  const [gps, setGps] = useState<ChatPoint | null>(null);
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState<{ id: string; label: string; point: ChatPoint }[]>([]);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    mounted.current = true;
    if (element && !element.open) element.showModal();
    return () => {
      mounted.current = false;
      sequence.current++;
      lookup.current?.abort();
      if (element?.open) element.close();
    };
  }, []);

  function locate() {
    setError("");
    if (preview) { setPoint(demoPoint); setGps(demoPoint); return; }
    if (!navigator.geolocation) { setError("Le GPS n’est pas disponible dans ce navigateur. Choisis une ville."); return; }
    const token = ++sequence.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (sequence.current !== token || !mounted.current) return;
      setLocating(false);
      if (!valid(coords.latitude, coords.longitude)) { setError("Position indisponible. Choisis une ville."); return; }
      const result = approximate(coords.latitude, coords.longitude);
      setPoint(result); setGps(result);
    }, ({ code }) => {
      if (sequence.current !== token || !mounted.current) return;
      setLocating(false);
      setError(code === 1 ? "Safari n’a pas accès à ta position. Autorise-le dans ses réglages ou choisis une ville." : "Position indisponible. Réessaie ou choisis une ville.");
    }, { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 });
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    lookup.current?.abort();
    const controller = new AbortController();
    lookup.current = controller;
    setSearching(true); setError(""); setCities([]);
    try {
      const term = query.trim();
      const params = new URLSearchParams({ [/^\d{5}$/.test(term) ? "codePostal" : "nom"]: term, fields: "nom,centre,codesPostaux", boost: "population", limit: "6" });
      const response = await fetch("https://geo.api.gouv.fr/communes?" + params, {
        signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw Error();
      const rows = await response.json() as { code?: string; nom?: string; codesPostaux?: string[]; centre?: { coordinates?: [number, number] } }[];
      const results = rows.flatMap((city) => {
        const [lng, lat] = city.centre?.coordinates ?? [];
        return city.code && city.nom && typeof lng === "number" && valid(lat, lng)
          ? [{ id: city.code, label: city.nom + (city.codesPostaux?.[0] ? " · " + city.codesPostaux[0] : ""), point: approximate(lat, lng) }] : [];
      });
      if (!mounted.current || controller.signal.aborted) return;
      setCities(results);
      if (!results.length) setError("Aucune ville trouvée.");
    } catch { if (!controller.signal.aborted && mounted.current) setError("Recherche indisponible. Tu peux choisir un point sur la carte."); }
    finally { if (!controller.signal.aborted && mounted.current) setSearching(false); }
  }

  async function send() {
    if (!point || busy) return;
    setBusy(true); setError("");
    try {
      if (await onSend(point)) onClose();
      else if (mounted.current) setError("Position non envoyée. Tu peux réessayer.");
    } catch { if (mounted.current) setError("Position non envoyée. Tu peux réessayer."); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby={title} className="conversation-location" onCancel={(event) => {
    event.preventDefault(); if (!busy) onClose();
  }}>
    <header><h2 id={title}>Envoyer une localisation</h2>
      <button type="button" aria-label="Fermer la localisation" disabled={busy} onClick={onClose}><X size={20} /></button>
    </header>
    <form className="conversation-location-search" onSubmit={(event) => void search(event)}>
      <input placeholder="Chercher une ville ou un code postal" aria-label="Ville ou code postal" maxLength={70} value={query} onChange={(event) => setQuery(event.target.value)} />
      <button disabled={query.trim().length < 2 || searching}>{searching ? "Recherche…" : "Chercher"}</button>
    </form>
    {!!cities.length && <ul aria-label="Villes trouvées">{cities.map((city) => <li key={city.id}><button type="button" onClick={() => {
      setPoint(city.point); setCities([]); setQuery(city.label);
    }}>{city.label}</button></li>)}</ul>}
    <ChatLocationMap point={point} select={setPoint} />
    <div className="conversation-location-actions">
      <button type="button" disabled={locating || busy} onClick={locate}><LocateFixed size={17} /> {locating ? "Localisation…" : preview ? "Position d’exemple" : "Ma position actuelle"}</button>
      {gps && <button type="button" disabled={busy} onClick={() => setPoint(gps)}>Revenir à ma position initiale</button>}
    </div>
    <p>{point ? "Position approximative sélectionnée." : "Choisis une ville, un point sur la carte ou ta position actuelle."} {preview ? "Rien n’est envoyé en mode concepteur." : "Seuls les participants de cette discussion verront le point. Pas de suivi en direct."}</p>
    {error && <p role="alert">{error}</p>}
    <button className="button button-gradient" type="button" disabled={!point || busy} onClick={() => void send()}><MapPin size={17} /> {busy ? "Envoi…" : "Envoyer la localisation"}</button>
  </dialog>;
}

export function sharedLocation(metadata?: string | null) {
  try {
    const point = JSON.parse(metadata ?? "");
    if (valid(point?.lat, point?.lng)) return {
      href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${point.lat},${point.lng}`),
      label: point.precision === "exact" ? "Ma position actuelle" : "Position approximative",
      lat: point.lat as number, lng: point.lng as number,
      exact: point.precision === "exact",
      address: point.precision === "exact" && typeof point.address === "string" ? point.address : "",
    };
  } catch {}
  return null;
}

function MiniMap({ lat, lng, exact }: { lat: number; lng: number; exact?: boolean }) {
  const [unavailable, setUnavailable] = useState(false);
  const z = exact ? 16 : 12;
  const n = 2 ** z;
  const radians = Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180;
  const x = Math.min(n - 1e-8, Math.max(0, ((lng + 180) / 360) * n));
  const y = Math.min(n - 1e-8, Math.max(0, (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * n));
  const tx = Math.floor(x), ty = Math.floor(y);
  return <div className="conversation-map-preview" aria-hidden="true">
    {!unavailable && <img alt="" loading="lazy"
      src={`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`}
      referrerPolicy="strict-origin-when-cross-origin" onError={() => setUnavailable(true)} />}
    <span className="conversation-map-marker" style={{
      left: unavailable ? "50%" : `${Math.min(94, Math.max(6, (x - tx) * 100))}%`,
      top: unavailable ? "50%" : `${Math.min(96, Math.max(18, (y - ty) * 100))}%`,
    }}><MapPin size={28} fill="#167951" color="white" /></span>
    {!unavailable && <small className="conversation-map-credit">© OpenStreetMap</small>}
  </div>;
}

export function ChatLocationLink({ metadata }: { metadata?: string | null }) {
  const location = sharedLocation(metadata);
  return location ? <div className="conversation-location-message">
    <a className="conversation-location-link" href={location.href} target="_blank" rel="noopener noreferrer" aria-label={`${location.label} : ouvrir dans Google Maps`}>
      <MiniMap lat={location.lat} lng={location.lng} exact={location.exact} />
      <strong>{location.label}<ExternalLink size={14} aria-hidden="true" /></strong>
      {location.address && <span className="conversation-location-address">{location.address}<small>Adresse estimée</small></span>}
    </a>
  </div> : <span>Position indisponible.</span>;
}

export function CurrentLocationCard({ preview, onClose, onSend }: {
  preview: boolean; onClose: () => void; onSend: (point: ChatPoint) => Promise<boolean>;
}) {
  const [point, setPoint] = useState<ChatPoint | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lookingUpAddress, setLookingUpAddress] = useState(false);
  const abortAddress = useRef<AbortController | null>(null);
  useEffect(() => () => abortAddress.current?.abort(), []);
  const sent = useRef(false);
  useEffect(() => {
    let active = true;
    if (preview) { setPoint({ ...demoPoint, precision: "exact" }); setLoading(false); return; }
    if (!navigator.geolocation) { setError("Le GPS est indisponible dans ce navigateur."); setLoading(false); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!active) return;
      setLoading(false);
      if (!valid(coords.latitude, coords.longitude)) { setError("Je n’ai pas pu obtenir ta position."); return; }
      setPoint({ lat: coords.latitude, lng: coords.longitude, precision: "exact" });
    }, ({ code }) => {
      if (!active) return;
      setLoading(false);
      setError(code === 1 ? "Le navigateur n’a pas accès à ta position. Vérifie ses réglages de localisation." : "Position introuvable. Tu peux fermer puis réessayer.");
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12_000 });
    return () => { active = false; };
  }, [preview]);
  async function findAddress() {
    if (!point || lookingUpAddress || busy) return;
    if (preview) { setPoint({ ...point, address: "Rue de démonstration, Lyon (exemple)" }); return; }
    const controller = new AbortController();
    abortAddress.current?.abort();
    abortAddress.current = controller;
    setLookingUpAddress(true);
    setError("");
    const timeout = window.setTimeout(() => controller.abort("timeout"), 5000);
    try {
      const url = new URL("https://data.geopf.fr/geocodage/reverse");
      url.search = new URLSearchParams({ lat: String(point.lat), lon: String(point.lng), index: "address", limit: "1" }).toString();
      const response = await fetch(url, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!response.ok) throw Error();
      const data = await response.json() as { features?: { properties?: { label?: unknown } }[] };
      const label = data.features?.[0]?.properties?.label;
      if (typeof label !== "string" || !label.trim()) throw Error();
      setPoint({ ...point, address: label.trim().slice(0, 180) });
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout")
        setError("Adresse introuvable. Tu peux envoyer le point GPS sans libellé.");
    } finally { window.clearTimeout(timeout); if (abortAddress.current === controller) setLookingUpAddress(false); }
  }
  async function send() {
    if (!point || sent.current) return;
    sent.current = true;
    setBusy(true);
    setError("");
    try { if (await onSend(point)) { onClose(); return; } }
    catch {}
    sent.current = false;
    setBusy(false);
    setError("La position n’a pas été envoyée. Réessaie.");
  }
  return <section className="conversation-current-location" aria-label="Envoyer ma position actuelle">
    <div><strong>Envoyer ma position actuelle</strong>
      <button type="button" className="conversation-tool-icon" aria-label="Annuler l’envoi de ma position" disabled={busy} onClick={onClose}><X size={17} /></button>
    </div>
    {point ? <MiniMap lat={point.lat} lng={point.lng} exact /> : <div className="conversation-current-pin" aria-hidden="true"><MapPin size={31} /></div>}
    <p>{loading ? "Recherche de ta position…" : preview ? "Position d’exemple. Aucun partage réel." : "Ta position précise sera visible uniquement dans cette discussion. Pas de suivi en direct."}</p>
    {point && <div className="conversation-address-options">
      {point.address ? <>
        <span>{point.address} <small>Adresse estimée</small></span>
        <button type="button" onClick={() => setPoint((previous) => previous ? { lat: previous.lat, lng: previous.lng, precision: "exact" } : null)} disabled={busy}>Retirer l’adresse</button>
      </> : <button type="button" onClick={() => void findAddress()} disabled={lookingUpAddress || busy}>
        {lookingUpAddress ? "Recherche…" : preview ? "Afficher une adresse d’exemple" : "Rechercher l’adresse avec l’IGN"}
      </button>}
    </div>}
    {error && <p role="alert">{error}</p>}
    <button className="button button-gradient" type="button" disabled={!point || busy || lookingUpAddress} onClick={() => void send()}>{busy ? "Envoi…" : "Envoyer"}</button>
  </section>;
}
