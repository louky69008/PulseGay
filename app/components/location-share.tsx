"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { LatLngTuple, Map as LeafletMap, Marker } from "leaflet";
import { MapPin, Search, X } from "lucide-react";
import "./location-share.css";

const LYON: LatLngTuple = [45.748, 4.86];

export type SharedCoords = { lat: number; lng: number };

type Props = {
  open: boolean;
  accent?: string;
  onClose: () => void;
  onSend: (coords: SharedCoords) => void;
};

export function LocationShare({
  open,
  accent = "#e90f6d",
  onClose,
  onSend,
}: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const engine = useRef<{
    leaflet: typeof import("leaflet");
    map: LeafletMap;
    marker: Marker;
  } | null>(null);
  const [mode, setMode] = useState<"quick" | "map">("quick");
  const [coords, setCoords] = useState<SharedCoords>({
    lat: LYON[0],
    lng: LYON[1],
  });
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [initial, setInitial] = useState<SharedCoords | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("quick");
    setStatus("");
    setQuery("");
    setBusy(true);
    if (!navigator.geolocation) {
      setCoords({ lat: LYON[0], lng: LYON[1] });
      setInitial({ lat: LYON[0], lng: LYON[1] });
      setStatus("Position démo Lyon (géoloc indisponible).");
      setBusy(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        setInitial(next);
        setBusy(false);
      },
      () => {
        const next = { lat: LYON[0], lng: LYON[1] };
        setCoords(next);
        setInitial(next);
        setStatus("Position refusée — aperçu sur Lyon.");
        setBusy(false);
      },
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 },
    );
  }, [open]);

  useEffect(() => {
    if (!open || mode !== "map" || !canvas.current) return;
    let active = true;
    let map: LeafletMap | undefined;
    void import("leaflet").then((leaflet) => {
      if (!active || !canvas.current) return;
      map = leaflet.map(canvas.current, {
        scrollWheelZoom: true,
        maxZoom: 17,
      });
      map.setView([coords.lat, coords.lng], 14);
      map.attributionControl.setPrefix(false);
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxNativeZoom: 19,
          maxZoom: 17,
          className: "loc-share-tiles",
        })
        .addTo(map);
      const marker = leaflet
        .marker([coords.lat, coords.lng], { draggable: true })
        .addTo(map);
      marker.on("dragend", () => {
        const at = marker.getLatLng();
        setCoords({ lat: at.lat, lng: at.lng });
      });
      map.on("click", (event) => {
        marker.setLatLng(event.latlng);
        setCoords({ lat: event.latlng.lat, lng: event.latlng.lng });
      });
      engine.current = { leaflet, map, marker };
    });
    return () => {
      active = false;
      engine.current = null;
      map?.remove();
    };
    // Mount once when switching to map mode for this open session.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- coords seed at mount only
  }, [open, mode]);

  useEffect(() => {
    const eng = engine.current;
    if (!eng) return;
    eng.marker.setLatLng([coords.lat, coords.lng]);
  }, [coords]);

  if (!open) return null;

  const searchCity = async (event: React.FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    if (!q) return;
    setBusy(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
        { headers: { Accept: "application/json" } },
      );
      const rows = (await response.json()) as { lat: string; lon: string }[];
      if (!rows[0]) {
        setStatus("Ville introuvable.");
        return;
      }
      const next = { lat: Number(rows[0].lat), lng: Number(rows[0].lon) };
      setCoords(next);
      engine.current?.map.setView([next.lat, next.lng], 14);
      setStatus("");
    } catch {
      setStatus("Recherche indisponible.");
    } finally {
      setBusy(false);
    }
  };

  const resetInitial = () => {
    if (!initial) return;
    setCoords(initial);
    engine.current?.map.setView([initial.lat, initial.lng], 14);
  };

  return (
    <div className="loc-share-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="loc-share-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="loc-share-title"
        style={{ ["--loc-accent" as string]: accent }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="loc-share-head">
          <h2 id="loc-share-title">
            {mode === "map" ? "Envoyer une localisation" : "Envoyer ma position actuelle"}
          </h2>
          <button type="button" aria-label="Fermer" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {mode === "quick" ? (
          <div className="loc-share-quick">
            <div className={`loc-share-pin${busy ? " is-loading" : ""}`} aria-hidden="true">
              <MapPin size={36} />
            </div>
            <p>
              {busy
                ? "Localisation en cours…"
                : status || "Ta position actuelle sera envoyée dans le chat."}
            </p>
            <button
              type="button"
              className="loc-share-send"
              disabled={busy}
              onClick={() => onSend(coords)}
            >
              ENVOYER
            </button>
            <button
              type="button"
              className="loc-share-link"
              onClick={() => setMode("map")}
            >
              Choisir sur la carte
            </button>
          </div>
        ) : (
          <div className="loc-share-map-panel">
            <form className="loc-share-search" onSubmit={(e) => void searchCity(e)}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Chercher une ville"
                placeholder="Chercher une ville"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </form>
            <div ref={canvas} className="loc-share-canvas" aria-label="Carte" />
            <button
              type="button"
              className="loc-share-send"
              disabled={busy}
              onClick={() => onSend(coords)}
            >
              ENVOYER
            </button>
            <button type="button" className="loc-share-link" onClick={resetInitial}>
              Revenir à ma position initiale
            </button>
            {status ? <p className="loc-share-status">{status}</p> : null}
          </div>
        )}
      </div>
    </div>
  );
}
