"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LatLngTuple, Map as LeafletMap } from "leaflet";
import { ArrowLeft, LocateFixed, MapPin, RotateCw, Search, SlidersHorizontal } from "lucide-react";

type Position = {
  mode: "approximate" | "exact";
  latitude: number;
  longitude: number;
  updatedAt: string;
};
type Member = Position & {
  id: string;
  pseudo: string;
  city: string;
  photo: string | null;
  photoOffset?: string;
  online?: boolean;
};
export type MapData = { own: Position | null; members: Member[] };
type Sharing = Position["mode"] | "hidden";
const precision = { approximate: "Position approximative", exact: "Position exacte" };
const france: LatLngTuple = [46.5, 2.5];

function avatar(member: Member) {
  if (!member.photo) return document.createTextNode(member.pseudo.slice(0, 2).toUpperCase());
  if (member.photoOffset) {
    const portrait = document.createElement("span");
    portrait.className = "pulse-map-example-photo";
    portrait.style.backgroundImage = `url("${member.photo}")`;
    portrait.style.backgroundPosition = member.photoOffset;
    return portrait;
  }
  const image = document.createElement("img");
  image.src = member.photo;
  image.alt = "";
  return image;
}

function MapView({ members, own, city }: { members: Member[]; own: Position | null; city: string }) {
  const canvas = useRef<HTMLDivElement>(null);
  const lastCity = useRef<string | null>(null);
  const [engine, setEngine] = useState<{ leaflet: typeof import("leaflet"); map: LeafletMap } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let map: LeafletMap | undefined;
    void import("leaflet").then((leaflet) => {
      if (!active || !canvas.current) return;
      map = leaflet.map(canvas.current, { scrollWheelZoom: false, maxZoom: 16 });
      map.setView(france, 5);
      map.attributionControl.setPrefix(false);
      const tiles = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxNativeZoom: 12,
        maxZoom: 16,
        referrerPolicy: "strict-origin-when-cross-origin",
        className: "pulse-map-tiles",
      }).addTo(map);
      tiles.on("tileerror", () => setError("Le fond de carte est momentanément indisponible. La liste reste accessible."));
      tiles.on("tileload", () => setError(""));
      setEngine({ leaflet, map });
    }).catch(() => {
      if (active) setError("Impossible de charger la carte. La liste reste accessible.");
    });
    return () => {
      active = false;
      map?.remove();
      lastCity.current = null;
    };
  }, []);

  useEffect(() => {
    if (!engine) return;
    const { leaflet, map } = engine;
    if (!map.getPane("markerPane")) return;
    const markers = leaflet.layerGroup().addTo(map);
    const groups = new Map<string, Member[]>();
    for (const member of members) {
      const key = `${member.latitude},${member.longitude}`;
      const group = groups.get(key) ?? [];
      group.push(member);
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      const first = group[0];
      const marker = document.createElement("span");
      const online = group.some((member) => member.online);
      marker.className = `pulse-map-avatar${online ? " is-online" : ""}`;
      marker.appendChild(avatar(first));
      if (group.length > 1) {
        const count = document.createElement("small");
        count.textContent = String(group.length);
        marker.appendChild(count);
      }
      const label = group.length === 1 ? first.pseudo : `${group.length} membres à cet endroit`;
      const popup = document.createElement("div");
      popup.className = "pulse-map-popup";
      for (const member of group) {
        const row = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = member.pseudo;
        const detail = document.createElement("small");
        detail.textContent = `${member.city} · ${precision[member.mode]}`;
        row.appendChild(name);
        row.appendChild(detail);
        popup.appendChild(row);
      }
      const location = leaflet.marker([first.latitude, first.longitude], {
        icon: leaflet.divIcon({
          html: marker,
          className: "pulse-map-marker",
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        }),
        title: label,
        alt: label,
      }).bindPopup(popup).addTo(markers);
      location.getElement()?.setAttribute("aria-label", label);
    }
    if (own) {
      leaflet.circleMarker([own.latitude, own.longitude], {
        radius: 9,
        color: "#fff",
        weight: 2,
        fillColor: "#3b82f6",
        fillOpacity: 1,
      }).bindPopup("Ta position").addTo(markers);
    }
    if ((lastCity.current !== city && members.length) || (lastCity.current === null && own)) {
      const points: LatLngTuple[] = members.map(({ latitude, longitude }) => [latitude, longitude]);
      if (!city && own) points.push([own.latitude, own.longitude]);
      if (points.length) map.fitBounds(points, { maxZoom: 11, padding: [24, 24] });
      lastCity.current = city;
    }
    return () => { markers.remove(); };
  }, [engine, members, own, city]);

  return (
    <div className="pulse-map-frame">
      <div ref={canvas} className="pulse-map-canvas" aria-label="Carte des membres" />
      {own && engine && (
        <button type="button" className="pulse-map-locate" aria-label="Centrer sur ma position partagée"
          onClick={() => engine.map.setView([own.latitude, own.longitude], 12)}>
          <LocateFixed size={19} />
        </button>
      )}
      {error && <p className="pulse-map-tile-status" role="status">{error}</p>}
    </div>
  );
}

function normalizeCity(city: string) {
  return city.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
}

export function MemberMap({ previewData, fromProfile = false }: { previewData?: MapData; fromProfile?: boolean }) {
  const [data, setData] = useState<MapData | null>(previewData ?? null);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [view, setView] = useState<"map" | "list">("map");
  const [settings, setSettings] = useState(fromProfile);
  const [mode, setMode] = useState<Sharing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const currentRequest = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (previewData) return;
    currentRequest.current?.abort();
    const controller = new AbortController();
    currentRequest.current = controller;
    try {
      const response = await fetch("/api/carte", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error();
      const result = (await response.json()) as MapData;
      if (!controller.signal.aborted) {
        setData((current) => JSON.stringify(current) === JSON.stringify(result) ? current : result);
        setError("");
      }
    } catch {
      if (!controller.signal.aborted) {
        setData(null);
        setError("Impossible de charger la carte. Réessaie ou reconnecte-toi.");
      }
    }
  }, [previewData]);

  useEffect(() => {
    if (previewData) return;
    const initial = window.setTimeout(refresh, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 25_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      currentRequest.current?.abort();
    };
  }, [previewData, refresh]);

  const members = useMemo(() => data?.members.filter(
    (member) => !city || normalizeCity(member.city).includes(city),
  ) ?? [], [data, city]);
  const chosen = mode ?? data?.own?.mode ?? "hidden";

  const save = async () => {
    if (previewData) {
      const own = chosen === "hidden" ? null : {
        mode: chosen,
        latitude: 45.76,
        longitude: 4.84,
        updatedAt: new Date().toISOString(),
      };
      setData({ ...previewData, own });
      setMode(null);
      setNotice("Réglage simulé pour cet aperçu.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let coordinates: { latitude: number; longitude: number } | undefined;
      if (chosen !== "hidden") {
        if (!navigator.geolocation) throw new Error("Ton navigateur ne permet pas la géolocalisation.");
        const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, (failure) => {
            reject(new Error(failure.code === 1
              ? "L’accès à ta position a été refusé. Tu peux le modifier dans les réglages du navigateur."
              : "Impossible d’obtenir ta position. Réessaie."));
          }, { enableHighAccuracy: chosen === "exact", timeout: 12_000, maximumAge: 0 });
        });
        const round = (value: number) => Math.round(value * 50) / 50;
        coordinates = chosen === "approximate"
          ? { latitude: round(coords.latitude), longitude: round(coords.longitude) }
          : { latitude: coords.latitude, longitude: coords.longitude };
      }
      const response = await fetch("/api/carte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: chosen, ...coordinates }),
      });
      if (!response.ok) throw new Error("Impossible d’enregistrer ce réglage. Réessaie.");
      await refresh();
      setMode(null);
      setNotice(chosen === "hidden" ? "Ta position est masquée." : "Ta position a été partagée.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible d’enregistrer ce réglage.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="pulse-map-page">
      <header className="pulse-map-topbar">
        <a
          className="pulse-map-back"
          href={fromProfile ? "/espace?onglet=profil" : "/espace?onglet=profils"}
          aria-label={fromProfile ? "Retour profil" : "Retour découverte"}
        >
          <ArrowLeft size={18} />
        </a>
        <h1>Carte</h1>
        <div className="pulse-map-topbar-actions">
          {!previewData && (
            <button
              type="button"
              aria-label="Actualiser les positions"
              onClick={() => void refresh()}
            >
              <RotateCw size={18} />
            </button>
          )}
          <button
            type="button"
            className="pulse-map-filters"
            aria-label="Filtres"
            aria-pressed={view === "list"}
            onClick={() => setView((current) => (current === "map" ? "list" : "map"))}
          >
            <SlidersHorizontal size={18} />
          </button>
        </div>
      </header>
      {previewData && (
        <p className="pulse-map-feedback">Aperçu concepteur · Positions fictives</p>
      )}
      <form
        className="pulse-map-search"
        onSubmit={(event) => {
          event.preventDefault();
          setCity(normalizeCity(query));
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label="Rechercher une ville parmi les profils"
          placeholder="Rechercher une ville"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (!event.target.value) setCity("");
          }}
        />
        <button
          type="button"
          className="pulse-map-search-filter"
          aria-label="Filtres / liste"
          aria-pressed={view === "list"}
          onClick={() => setView((current) => (current === "map" ? "list" : "map"))}
        >
          <SlidersHorizontal size={18} />
        </button>
      </form>
      {view === "map" && data && <MapView members={members} own={data.own} city={city} />}
      {view === "list" && members.length > 0 && (
        <ul className="pulse-map-list">
          {members.map((member) => (
            <li key={member.id}>
              <span className={`pulse-map-avatar${member.online ? " is-online" : ""}`}>
                {member.photoOffset ? (
                  <span className="pulse-map-example-photo"
                    style={{ backgroundImage: `url("${member.photo}")`, backgroundPosition: member.photoOffset }} />
                ) : member.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Le portrait privé est servi par l’API authentifiée.
                  <img src={member.photo} alt="" />
                ) : member.pseudo.slice(0, 2).toUpperCase()}
              </span>
              <div><strong>{member.pseudo}</strong><small>{member.city} · {precision[member.mode]}</small></div>
            </li>
          ))}
        </ul>
      )}
      {data && members.length === 0 && (
        <p className="pulse-map-feedback" role="status">
          {city ? "Aucune position partagée pour cette ville." : "Aucun autre membre n’a partagé sa position."}
        </p>
      )}
      <section className="pulse-map-sharing">
        <button type="button" className="pulse-map-settings" aria-expanded={settings}
          onClick={() => setSettings((open) => !open)}>
          <MapPin size={18} /> Ma position
          <span>{!data ? "…" : data.own ? precision[data.own.mode] : "Masquée"}</span>
        </button>
        {settings && (
          <div className="pulse-map-controls">
            <fieldset disabled={busy || !data}>
              <legend>Visibilité sur la carte</legend>
              <label><input type="radio" name="visibility" checked={chosen === "hidden"} onChange={() => setMode("hidden")} /> Masquée</label>
              <label><input type="radio" name="visibility" checked={chosen === "approximate"} onChange={() => setMode("approximate")} /> Approximative</label>
              <label><input type="radio" name="visibility" checked={chosen === "exact"} onChange={() => setMode("exact")} /> Exacte</label>
            </fieldset>
            {chosen === "approximate" && <p>Le point est arrondi à une zone d’environ 2 km. Il est visible par les membres majeurs inscrits.</p>}
            {chosen === "exact" && <p>La position fournie par ton appareil sera visible par tous les membres majeurs inscrits qui consultent la carte. Tu peux la masquer à tout moment.</p>}
            {chosen === "hidden" && <p>Masquer ta position la retire de la carte.</p>}
            <button type="button" className="pulse-map-confirm" disabled={busy || !data} onClick={() => void save()}>
              <MapPin size={17} /> {busy ? "Enregistrement…" : chosen === "hidden" ? "Masquer ma position" : `Partager ma position ${chosen === "exact" ? "exacte" : "approximative"}`}
            </button>
          </div>
        )}
      </section>
      {notice && <p className="pulse-map-feedback" role="status">{notice}</p>}
      {error && <p className="pulse-map-feedback pulse-map-error" role="alert">{error}</p>}
      <a className="pulse-map-correction" href="https://www.openstreetmap.org/fixthemap">Signaler une erreur de carte</a>
    </main>
  );
}
