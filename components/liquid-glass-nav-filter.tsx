"use client";

import { useEffect, useState, type RefObject } from "react";

export const LIQUID_GLASS_NAV_FILTER_ID = "liquid-glass-nav-filter";

const DEFAULT_W = 480;
const DEFAULT_H = 54;
const BEZEL_PX = 16;
const DISPLACEMENT_SCALE = 12;
const CHROMATIC_DISPERSION = 0.05;

function roundedRectField(
  x: number,
  y: number,
  hw: number,
  hh: number,
  r: number,
) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const qx = ax - (hw - r);
  const qy = ay - (hh - r);
  const sx = x < 0 ? -1 : 1;
  const sy = y < 0 ? -1 : 1;

  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1;
    return {
      d: len - r,
      nx: (qx / len) * sx,
      ny: (qy / len) * sy,
    };
  }
  if (qx > qy) {
    return { d: qx - r, nx: sx, ny: 0 };
  }
  return { d: qy - r, nx: 0, ny: sy };
}

/**
 * Generates an SDF pill-bezel displacement map data URL:
 * Red = horizontal pull, Green = vertical pull, 128 = neutral center.
 */
function buildCapsuleDisplacementMap(w: number, h: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const hw = w / 2;
  const hh = h / 2;
  const radius = hh; // true capsule / pill radius
  const bezel = Math.min(BEZEL_PX, hh * 0.62);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = px + 0.5 - hw;
      const y = py + 0.5 - hh;
      const f = roundedRectField(x, y, hw, hh, radius);
      const inside = -f.d;
      let vx = 0;
      let vy = 0;

      if (inside < bezel && inside > -1) {
        const t = 1 - Math.max(0, inside) / bezel;
        // Steep smoothstep profile near the rim mimics a curved convex glass edge
        const smooth = t * t * (3 - 2 * t);
        const m = Math.pow(smooth, 1.55);
        vx = -f.nx * m;
        vy = -f.ny * m;
      }

      const idx = (py * w + px) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + vx * 127)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + vy * 127)));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

function isChromiumBackdropRefractionSupported(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) {
    return false;
  }
  const uaData = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
    .userAgentData;
  const isChromiumBrand = uaData?.brands?.some((b) => /Chromium/.test(b.brand)) ?? false;
  const isChromiumUA =
    /Chrome\/\d+/.test(navigator.userAgent) &&
    !/Firefox|FxiOS|EdgiOS|CriOS/.test(navigator.userAgent);
  if (!isChromiumBrand && !isChromiumUA) return false;
  return Boolean(window.CSS && CSS.supports("backdrop-filter", "url(#a)"));
}

interface FilterState {
  href: string;
  w: number;
  h: number;
  active: boolean;
}

export function LiquidGlassNavFilter({
  targetRef,
}: {
  targetRef: RefObject<HTMLElement | null>;
}) {
  const [state, setState] = useState<FilterState>({
    href: "",
    w: DEFAULT_W,
    h: DEFAULT_H,
    active: false,
  });

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    const rtQuery = window.matchMedia("(prefers-reduced-transparency: reduce)");
    let lastW = 0;
    let lastH = 0;

    const update = () => {
      if (!isChromiumBackdropRefractionSupported()) {
        el.removeAttribute("data-refract");
        setState((prev) => (prev.active ? { ...prev, active: false } : prev));
        return;
      }

      const rect = el.getBoundingClientRect();
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(36, Math.round(rect.height));
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;

      const href = buildCapsuleDisplacementMap(w, h);
      if (!href) return;
      el.setAttribute("data-refract", "active");
      setState({ href, w, h, active: true });
    };

    const ro = new ResizeObserver(update);
    ro.observe(el);
    rtQuery.addEventListener("change", update);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(update);
    }
    update();

    return () => {
      ro.disconnect();
      rtQuery.removeEventListener("change", update);
      el.removeAttribute("data-refract");
    };
  }, [targetRef]);

  const rScale = DISPLACEMENT_SCALE;
  const gScale = DISPLACEMENT_SCALE * (1 - CHROMATIC_DISPERSION);
  const bScale = DISPLACEMENT_SCALE * (1 - 2 * CHROMATIC_DISPERSION);
  const mapBlur = Math.max(1.5, Math.min(3.5, (state.h / 2) * 0.14)).toFixed(1);

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{
        position: "absolute",
        width: 0,
        height: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <defs>
        <filter
          id={LIQUID_GLASS_NAV_FILTER_ID}
          x="0"
          y="0"
          width={state.w}
          height={state.h}
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          {state.active && state.href ? (
            <>
              <feImage
                href={state.href}
                x="0"
                y="0"
                width={state.w}
                height={state.h}
                preserveAspectRatio="none"
                result="rawMap"
              />
              <feGaussianBlur in="rawMap" stdDeviation={mapBlur} result="map" />

              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={rScale.toFixed(2)}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispR"
              />
              <feColorMatrix
                in="dispR"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="r"
              />

              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={gScale.toFixed(2)}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispG"
              />
              <feColorMatrix
                in="dispG"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="g"
              />

              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={bScale.toFixed(2)}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispB"
              />
              <feColorMatrix
                in="dispB"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="b"
              />

              <feComposite in="r" in2="g" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="rg" />
              <feComposite in="rg" in2="b" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" />
            </>
          ) : (
            <feDisplacementMap
              in="SourceGraphic"
              in2="SourceGraphic"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          )}
        </filter>
      </defs>
    </svg>
  );
}
