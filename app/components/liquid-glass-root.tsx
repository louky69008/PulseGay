"use client";

import { useEffect } from "react";

/**
 * Displacement map Apple Liquid Glass — SDF rounded-rect + bezel.
 * R = X, G = Y, 128 = neutre. Courbure uniquement sur le rim.
 * Recette: liquidglassdesign.com / kube.io (WWDC Liquid Glass).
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
 * Active html.lg-refract (Chromium), génère la map de réfraction
 * pour le bandeau salons + surfaces .liquid-glass, suit le pointeur specular.
 */
export function LiquidGlassRoot() {
  useEffect(() => {
    const chromium = isChromium();
    if (chromium) document.documentElement.classList.add("lg-refract");

    const feMap = document.getElementById("apple-lg-map") as SVGFEImageElement | null;
    const feDisp = document.getElementById("apple-lg-disp") as SVGFEDisplacementMapElement | null;

    const syncMap = () => {
      if (!chromium || !feMap || !feDisp) return;
      const target =
        document.querySelector<HTMLElement>(".salon-image-nav--bottom") ||
        document.querySelector<HTMLElement>(".liquid-glass");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      const radius = Math.min(w, h) / 2;
      const bezel = Math.max(14, Math.round(Math.min(w, h) * 0.28));
      const scale = Math.round(Math.min(72, Math.max(28, bezel * 1.8)));
      feMap.setAttribute("width", String(w));
      feMap.setAttribute("height", String(h));
      feMap.setAttribute("href", makeDisplacementMap(w, h, radius, bezel));
      feDisp.setAttribute("scale", String(scale));
    };

    let mapRaf = 0;
    const scheduleMap = () => {
      if (mapRaf) return;
      mapRaf = requestAnimationFrame(() => {
        mapRaf = 0;
        syncMap();
      });
    };

    if (chromium) {
      scheduleMap();
      const ro = new ResizeObserver(scheduleMap);
      const watch = () => {
        document.querySelectorAll<HTMLElement>(".salon-image-nav--bottom, .liquid-glass").forEach((el) => {
          ro.observe(el);
        });
      };
      watch();
      const mo = new MutationObserver(() => {
        watch();
        scheduleMap();
      });
      mo.observe(document.body, { childList: true, subtree: true });

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let raf = 0;
      let px = 0;
      let py = 0;

      const applyPointer = () => {
        raf = 0;
        const nodes = document.querySelectorAll<HTMLElement>(".liquid-glass, .salon-image-nav--bottom");
        for (const el of nodes) {
          const r = el.getBoundingClientRect();
          const inside =
            px >= r.left - 8 && px <= r.right + 8 && py >= r.top - 8 && py <= r.bottom + 8;
          if (!inside) {
            el.style.setProperty("--lg-active", "0");
            el.classList.remove("is-lensing");
            continue;
          }
          const x = ((px - r.left) / Math.max(1, r.width)) * 100;
          const y = ((py - r.top) / Math.max(1, r.height)) * 100;
          el.style.setProperty("--lg-x", `${Math.min(100, Math.max(0, x))}%`);
          el.style.setProperty("--lg-y", `${Math.min(100, Math.max(0, y))}%`);
          el.style.setProperty("--lg-active", "1");
          el.classList.add("is-lensing");
        }
      };

      const onMove = (event: PointerEvent) => {
        px = event.clientX;
        py = event.clientY;
        if (!raf) raf = requestAnimationFrame(applyPointer);
      };

      const onLeave = () => {
        document.querySelectorAll<HTMLElement>(".liquid-glass, .salon-image-nav--bottom").forEach((el) => {
          el.style.setProperty("--lg-active", "0");
          el.classList.remove("is-lensing");
        });
      };

      if (!reduce) {
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("blur", onLeave);
        document.addEventListener("pointerleave", onLeave);
      }

      return () => {
        if (mapRaf) cancelAnimationFrame(mapRaf);
        if (raf) cancelAnimationFrame(raf);
        ro.disconnect();
        mo.disconnect();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("blur", onLeave);
        document.removeEventListener("pointerleave", onLeave);
        document.documentElement.classList.remove("lg-refract");
      };
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let raf = 0;
    let px = 0;
    let py = 0;

    const apply = () => {
      raf = 0;
      const nodes = document.querySelectorAll<HTMLElement>(".liquid-glass, .salon-image-nav--bottom");
      for (const el of nodes) {
        const r = el.getBoundingClientRect();
        const inside =
          px >= r.left - 8 && px <= r.right + 8 && py >= r.top - 8 && py <= r.bottom + 8;
        if (!inside) {
          el.style.setProperty("--lg-active", "0");
          el.classList.remove("is-lensing");
          continue;
        }
        const x = ((px - r.left) / Math.max(1, r.width)) * 100;
        const y = ((py - r.top) / Math.max(1, r.height)) * 100;
        el.style.setProperty("--lg-x", `${Math.min(100, Math.max(0, x))}%`);
        el.style.setProperty("--lg-y", `${Math.min(100, Math.max(0, y))}%`);
        el.style.setProperty("--lg-active", "1");
        el.classList.add("is-lensing");
      }
    };

    const onMove = (event: PointerEvent) => {
      px = event.clientX;
      py = event.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    const onLeave = () => {
      document.querySelectorAll<HTMLElement>(".liquid-glass, .salon-image-nav--bottom").forEach((el) => {
        el.style.setProperty("--lg-active", "0");
        el.classList.remove("is-lensing");
      });
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", onLeave);
    document.addEventListener("pointerleave", onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("pointerleave", onLeave);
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
        <filter id="apple-lg-lens" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage id="apple-lg-map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
          <feDisplacementMap
            id="apple-lg-disp"
            in="SourceGraphic"
            in2="map"
            scale="48"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
