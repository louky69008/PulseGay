"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Home } from "lucide-react";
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

/** SDF rounded-rect displacement map — rim bend only (Apple Liquid Glass). */
function makeDisplacementMap(w: number, h: number, radius: number, bezel: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);

  const sdf = (x: number, y: number) => {
    const qx = Math.abs(x - w / 2) - (w / 2 - r);
    const qy = Math.abs(y - h / 2) - (h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inset = -sdf(x, y);
      let dx = 0;
      let dy = 0;
      if (inset > 0 && inset < bezel) {
        const nx = sdf(x + 1, y) - sdf(x - 1, y);
        const ny = sdf(x, y + 1) - sdf(x, y - 1);
        const len = Math.hypot(nx, ny) || 1;
        const t = 1 - inset / bezel;
        const strength = t * t * 0.85;
        dx = (-nx / len) * strength;
        dy = (-ny / len) * strength;
      }
      const i = (y * w + x) * 4;
      img.data[i] = 128 + dx * 127;
      img.data[i + 1] = 128 + dy * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function isChromium(): boolean {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
    .userAgentData?.brands;
  if (brands?.some((b) => b.brand === "Chromium")) return true;
  return /Chrome|Edg|OPR|Brave/i.test(navigator.userAgent) && !/Safari\/\d/.test(navigator.userAgent.replace(/Chrome.*$/, ""));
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
  const reduceMotion = useRef(false);
  const compactRef = useRef(false);
  const updateFromPointRef = useRef<(x: number, y: number, active?: boolean) => void>(() => {});
  const leaveRef = useRef<() => void>(() => {});

  const syncSelectionPill = useCallback(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    const track = list?.parentElement;
    if (!list || !pill || !track) return;
    const idx = SALON_TILES.findIndex((t) => t.id === room);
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
  }, [room]);

  // Single rAF loop: eased specular + dock magnification (no parallel pointer system)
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

  // Banner-owned Chromium refraction map (not shared)
  useEffect(() => {
    if (variant !== "bottom") return;
    const nav = navRef.current;
    if (!nav) return;
    const feMap = nav.querySelector("#salon-banner-lg-map") as SVGFEImageElement | null;
    const feDisp = nav.querySelector("#salon-banner-lg-disp") as SVGFEDisplacementMapElement | null;
    if (!feMap || !feDisp) return;

    const reduceTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
    const chromium = isChromium() && !reduceTransparency;
    if (!chromium) {
      nav.classList.remove("is-refracting");
      return;
    }

    nav.classList.add("is-refracting");
    let lastKey = "";
    let mapRaf = 0;

    const syncMap = () => {
      const rect = nav.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      const radius = Math.min(w, h) / 2;
      const bezel = Math.max(10, Math.round(Math.min(w, h) * 0.24));
      const scale = Math.round(Math.min(42, Math.max(18, bezel * 1.35)));
      const key = `${w}x${h}:${bezel}:${scale}`;
      if (key === lastKey) return;
      lastKey = key;
      feMap.setAttribute("width", String(w));
      feMap.setAttribute("height", String(h));
      feMap.setAttribute("href", makeDisplacementMap(w, h, radius, bezel));
      feDisp.setAttribute("scale", String(scale));
    };

    const scheduleMap = () => {
      if (mapRaf) return;
      mapRaf = requestAnimationFrame(() => {
        mapRaf = 0;
        syncMap();
      });
    };

    scheduleMap();
    const ro = new ResizeObserver(scheduleMap);
    ro.observe(nav);
    return () => {
      if (mapRaf) cancelAnimationFrame(mapRaf);
      ro.disconnect();
      nav.classList.remove("is-refracting");
    };
  }, [variant]);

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
      {variant === "bottom" && (
        <svg
          className="salon-banner-lg-svg"
          width="0"
          height="0"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <filter
              id="salon-banner-lg-lens"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                id="salon-banner-lg-map"
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="map"
              />
              <feDisplacementMap
                id="salon-banner-lg-disp"
                in="SourceGraphic"
                in2="map"
                scale="28"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}

      <div className="salon-lg-shell" aria-hidden="true">
        <div className="salon-lg-frost" />
        <div className="salon-lg-specular" />
        <div className="salon-lg-bevel" />
        <div className="salon-lg-rim" />
      </div>

      <div className="salon-image-nav-track">
        <span className="salon-lg-selection" ref={pillRef} aria-hidden="true" />
        <ul ref={listRef} className="salon-image-nav-list">
          <li className="salon-image-nav-home">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Lien natif vers l’accueil. */}
            <a className="salon-image-tile salon-image-tile--home" href="/" aria-label="Accueil PulseGay">
              <span className="salon-image-tile-media" aria-hidden="true">
                <Home size={22} strokeWidth={2.1} />
              </span>
              <span className="salon-image-tile-label">
                <strong>Accueil</strong>
              </span>
            </a>
          </li>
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
