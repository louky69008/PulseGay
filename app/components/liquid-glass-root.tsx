"use client";

import { useEffect } from "react";

/**
 * Displacement map Apple Liquid Glass — SDF rounded-rect + bezel.
 * R = X, G = Y, 128 = neutre. Courbure uniquement sur le rim.
 */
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
        const strength = t * t;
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

/**
 * Active html.lg-refract (Chromium) et génère une map de réfraction
 * dimensionnée uniquement pour le bandeau salons (.salon-image-nav--bottom).
 * Pas de suivi pointeur ici — room-navigation gère sa propre lumière.
 */
export function LiquidGlassRoot() {
  useEffect(() => {
    const chromium = isChromium();
    if (!chromium) return;

    document.documentElement.classList.add("lg-refract");

    const feMap = document.getElementById("salon-lg-map") as SVGFEImageElement | null;
    const feDisp = document.getElementById("salon-lg-disp") as SVGFEDisplacementMapElement | null;
    if (!feMap || !feDisp) {
      return () => {
        document.documentElement.classList.remove("lg-refract");
      };
    }

    let lastKey = "";
    let mapRaf = 0;
    let observed: HTMLElement | null = null;

    const syncMap = () => {
      const target = document.querySelector<HTMLElement>(".salon-image-nav--bottom");
      if (!target) {
        lastKey = "";
        return;
      }
      const rect = target.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      const radius = Math.min(w, h) / 2;
      const bezel = Math.max(12, Math.round(Math.min(w, h) * 0.26));
      const scale = Math.round(Math.min(56, Math.max(22, bezel * 1.55)));
      const key = `${w}x${h}:${radius}:${bezel}:${scale}`;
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

    const ro = new ResizeObserver(scheduleMap);

    const bindTarget = () => {
      const target = document.querySelector<HTMLElement>(".salon-image-nav--bottom");
      if (target === observed) return;
      if (observed) ro.unobserve(observed);
      observed = target;
      if (target) {
        ro.observe(target);
        scheduleMap();
      }
    };

    bindTarget();
    scheduleMap();

    const mo = new MutationObserver(bindTarget);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (mapRaf) cancelAnimationFrame(mapRaf);
      ro.disconnect();
      mo.disconnect();
      document.documentElement.classList.remove("lg-refract");
    };
  }, []);

  return (
    <svg
      className="site-lg-svg"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        {/* Banner-only refraction — sized to .salon-image-nav--bottom */}
        <filter id="salon-lg-lens" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage id="salon-lg-map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
          <feDisplacementMap
            id="salon-lg-disp"
            in="SourceGraphic"
            in2="map"
            scale="40"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
