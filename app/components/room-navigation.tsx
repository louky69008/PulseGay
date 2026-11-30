"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { ProfileRoom } from "../../lib/rooms";
import "./room-navigation.css";

export type SalonChoice = ProfileRoom | "after";

export const SALON_TILES: {
  id: SalonChoice;
  label: string;
  sub: string;
  image: string;
  accent: string;
}[] = [
  {
    id: "general",
    label: "Pulse",
    sub: "Gay / Bi / Hétéro",
    image: "/salons/general.svg",
    accent: "#fcb316",
  },
  {
    id: "pompeurs",
    label: "Les suceurs",
    sub: "Pompeurs",
    image: "/salons/pompeurs.svg",
    accent: "#b0102a",
  },
  {
    id: "trans-trav",
    label: "Trans / Trav",
    sub: "Salon dédié",
    image: "/salons/trans-trav.svg",
    accent: "#e90f6d",
  },
  {
    id: "after",
    label: "After d’After",
    sub: "Soirées appart",
    image: "/salons/after.svg",
    accent: "#9d00e3",
  },
];

function shortLabel(id: SalonChoice) {
  if (id === "general") return "Pulse";
  if (id === "pompeurs") return "Suceurs";
  if (id === "trans-trav") return "Trans/Trav";
  return "After";
}

type Props = {
  room: SalonChoice;
  onChange: (room: SalonChoice) => void;
  variant?: "bottom" | "inline";
};

const BASE = 1;
const MAX = 1.42;
const INFLUENCE = 96;

export function RoomNavigation({ room, onChange, variant = "bottom" }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const mediaRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pointer = useRef({ x: 50, y: 40, active: false });
  const scalesRef = useRef(SALON_TILES.map(() => BASE));
  const raf = useRef(0);
  const [, bump] = useState(0);

  const paint = useCallback(() => {
    raf.current = 0;
    bump((n) => (n + 1) % 1_000_000);
  }, []);

  const schedule = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number, active = true) => {
      const nav = navRef.current;
      if (!nav) return;
      const rect = nav.getBoundingClientRect();
      pointer.current = {
        active,
        x: Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)),
        y: Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)),
      };
      scalesRef.current = mediaRefs.current.map((node) => {
        if (!node || !active) return BASE;
        const r = node.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        const t = Math.max(0, 1 - dist / INFLUENCE);
        return BASE + (MAX - BASE) * t * t;
      });
      schedule();
    },
    [schedule],
  );

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    updateFromPoint(event.clientX, event.clientY, true);
  };
  const onPointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    updateFromPoint(event.clientX, event.clientY, true);
  };
  const onPointerLeave = () => {
    pointer.current = { ...pointer.current, active: false };
    scalesRef.current = SALON_TILES.map(() => BASE);
    schedule();
  };

  const { x, y, active } = pointer.current;
  const style = {
    ["--lg-x" as string]: `${x}%`,
    ["--lg-y" as string]: `${y}%`,
    ["--lg-active" as string]: active ? "1" : "0",
  } as CSSProperties;

  return (
    <nav
      ref={navRef}
      className={`salon-image-nav salon-image-nav--${variant}${active ? " is-lensing" : ""}`}
      aria-label="Changer de salon"
      style={style}
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerEnter}
    >
      <div className="salon-lg-shell" aria-hidden="true">
        <div className="salon-lg-frost" />
        <div className="salon-lg-specular" />
        <div className="salon-lg-rim" />
      </div>

      <ul className="salon-image-nav-list">
        {SALON_TILES.map((tile, index) => {
          const selected = room === tile.id;
          const scale = scalesRef.current[index] ?? BASE;
          return (
            <li key={tile.id} style={{ ["--dock-scale" as string]: scale }}>
              <button
                type="button"
                className={`salon-image-tile${selected ? " is-active" : ""}`}
                aria-pressed={selected}
                aria-label={`${tile.label} — ${tile.sub}`}
                style={{ ["--salon-accent" as string]: tile.accent }}
                onClick={() => onChange(tile.id)}
              >
                <span
                  className="salon-image-tile-media"
                  aria-hidden="true"
                  ref={(node) => {
                    mediaRefs.current[index] = node;
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={tile.image} alt="" width={56} height={56} draggable={false} />
                </span>
                <span className="salon-image-tile-label">
                  <strong>{shortLabel(tile.id)}</strong>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
