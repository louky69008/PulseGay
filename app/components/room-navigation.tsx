"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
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
const LIGHT_EASE = 0.16;
const SCALE_EASE = 0.22;
const SETTLE = 0.04;

export function RoomNavigation({ room, onChange, variant = "bottom" }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const mediaRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const roomRef = useRef(room);
  const reduceMotion = useRef(false);
  const compactRef = useRef(false);
  const updateFromPointRef = useRef<(x: number, y: number, active?: boolean) => void>(() => {});
  const leaveRef = useRef<() => void>(() => {});

  roomRef.current = room;

  const syncSelectionPill = useCallback(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    const track = list?.parentElement;
    if (!list || !pill || !track) return;
    const idx = SALON_TILES.findIndex((t) => t.id === roomRef.current);
    const btn = buttonRefs.current[idx];
    if (!btn) {
      pill.style.opacity = "0";
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    pill.style.opacity = "1";
    pill.style.width = `${btnRect.width}px`;
    pill.style.height = `${btnRect.height}px`;
    pill.style.transform = `translate3d(${btnRect.left - trackRect.left}px, ${btnRect.top - trackRect.top}px, 0)`;
  }, []);

  // Single rAF loop: eased light + dock scales via CSS vars (no React re-render)
  useEffect(() => {
    const light = {
      x: 50,
      y: 36,
      active: 0,
      tx: 50,
      ty: 36,
      tActive: 0,
    };
    const scales = SALON_TILES.map(() => BASE);
    const targetScales = SALON_TILES.map(() => BASE);
    let raf = 0;

    const paint = () => {
      raf = 0;
      const nav = navRef.current;
      if (!nav) return;

      const ease = reduceMotion.current ? 1 : LIGHT_EASE;
      const sEase = reduceMotion.current ? 1 : SCALE_EASE;

      light.x += (light.tx - light.x) * ease;
      light.y += (light.ty - light.y) * ease;
      light.active += (light.tActive - light.active) * ease;

      nav.style.setProperty("--lg-x", `${light.x}%`);
      nav.style.setProperty("--lg-y", `${light.y}%`);
      nav.style.setProperty("--lg-active", String(light.active));
      nav.classList.toggle("is-lensing", light.active > 0.08);

      let moving =
        Math.abs(light.tx - light.x) > SETTLE ||
        Math.abs(light.ty - light.y) > SETTLE ||
        Math.abs(light.tActive - light.active) > SETTLE;

      for (let i = 0; i < SALON_TILES.length; i++) {
        const next = scales[i]! + (targetScales[i]! - scales[i]!) * sEase;
        scales[i] = next;
        itemRefs.current[i]?.style.setProperty("--dock-scale", String(next));
        if (Math.abs(targetScales[i]! - next) > SETTLE) moving = true;
      }

      if (moving && !reduceMotion.current) {
        raf = requestAnimationFrame(paint);
        return;
      }

      if (reduceMotion.current) {
        light.x = light.tx;
        light.y = light.ty;
        light.active = light.tActive;
        nav.style.setProperty("--lg-x", `${light.x}%`);
        nav.style.setProperty("--lg-y", `${light.y}%`);
        nav.style.setProperty("--lg-active", String(light.active));
        for (let i = 0; i < SALON_TILES.length; i++) {
          scales[i] = targetScales[i]!;
          itemRefs.current[i]?.style.setProperty("--dock-scale", String(scales[i]));
        }
      }
    };

    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(paint);
    };

    updateFromPointRef.current = (clientX, clientY, active = true) => {
      const nav = navRef.current;
      if (!nav) return;

      if (reduceMotion.current) {
        light.tActive = 0;
        light.active = 0;
        for (let i = 0; i < SALON_TILES.length; i++) {
          targetScales[i] = BASE;
          scales[i] = BASE;
          itemRefs.current[i]?.style.setProperty("--dock-scale", "1");
        }
        nav.style.setProperty("--lg-active", "0");
        nav.classList.remove("is-lensing");
        return;
      }

      const rect = nav.getBoundingClientRect();
      light.tx = Math.min(100, Math.max(0, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
      light.ty = Math.min(100, Math.max(0, ((clientY - rect.top) / Math.max(1, rect.height)) * 100));
      light.tActive = active ? 1 : 0;

      for (let i = 0; i < SALON_TILES.length; i++) {
        const node = mediaRefs.current[i];
        if (!node || !active) {
          targetScales[i] = BASE;
          continue;
        }
        const r = node.getBoundingClientRect();
        const dist = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
        const t = Math.max(0, 1 - dist / INFLUENCE);
        targetScales[i] = BASE + (MAX - BASE) * t * t;
      }

      schedule();
    };

    leaveRef.current = () => {
      light.tActive = 0;
      for (let i = 0; i < SALON_TILES.length; i++) targetScales[i] = BASE;
      schedule();
    };

    return () => {
      if (raf) cancelAnimationFrame(raf);
      updateFromPointRef.current = () => {};
      leaveRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      reduceMotion.current = mq.matches;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useLayoutEffect(() => {
    syncSelectionPill();
  }, [syncSelectionPill, room, variant]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const ro = new ResizeObserver(() => syncSelectionPill());
    ro.observe(list);
    window.addEventListener("resize", syncSelectionPill);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncSelectionPill);
    };
  }, [syncSelectionPill]);

  // Scroll → compact pill (bottom variant only)
  useEffect(() => {
    if (variant !== "bottom") return;
    const nav = navRef.current;
    if (!nav) return;

    let lastY = window.scrollY;
    let scrollRaf = 0;
    const THRESHOLD = 10;

    const applyCompact = (next: boolean) => {
      if (compactRef.current === next) return;
      compactRef.current = next;
      nav.classList.toggle("is-compact", next);
      requestAnimationFrame(() => syncSelectionPill());
    };

    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (reduceMotion.current) {
          applyCompact(false);
          lastY = window.scrollY;
          return;
        }
        const y = window.scrollY;
        const dy = y - lastY;
        if (y < 24) {
          applyCompact(false);
        } else if (dy > THRESHOLD) {
          applyCompact(true);
        } else if (dy < -THRESHOLD) {
          applyCompact(false);
        }
        lastY = y;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    };
  }, [variant, syncSelectionPill]);

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    updateFromPointRef.current(event.clientX, event.clientY, true);
  };
  const onPointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    updateFromPointRef.current(event.clientX, event.clientY, true);
  };
  const onPointerLeave = () => {
    leaveRef.current();
  };

  return (
    <nav
      ref={navRef}
      className={`salon-image-nav salon-image-nav--${variant}`}
      aria-label="Changer de salon"
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerEnter}
    >
      <div className="salon-lg-shell" aria-hidden="true">
        <div className="salon-lg-frost" />
        <div className="salon-lg-specular" />
        <div className="salon-lg-bevel" />
        <div className="salon-lg-rim" />
      </div>

      <div className="salon-image-nav-track">
        <span className="salon-lg-selection" ref={pillRef} aria-hidden="true" />
        <ul ref={listRef} className="salon-image-nav-list">
          {SALON_TILES.map((tile, index) => {
            const selected = room === tile.id;
            return (
              <li
                key={tile.id}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
              >
                <button
                  type="button"
                  ref={(node) => {
                    buttonRefs.current[index] = node;
                  }}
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
      </div>
    </nav>
  );
}
