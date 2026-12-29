"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const BLOCK_SIZE = CELL - 2; // 8px crisp square pixels with 2px gap
const MAX_RADIUS_CELLS = 15; // ~150px organic radial reach
const FADE_IN_MS = 110;
const MIN_SPLASH_CELLS = 65;
const MAX_SPLASH_CELLS = 90;
const MAX_ACTIVE_CELLS = 540;

const INTERACTIVE_SELECTOR = [
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "label",
  "video",
  "audio",
  "summary",
  '[role="button"]',
  '[role="link"]',
  '[data-cursor="play" i]',
  '[data-cursor="scrub" i]',
  '[data-cursor="drag" i]',
  "[data-no-ripple]",
  "nav",
  ".navbar",
  ".video-card",
  ".project-card",
  ".grade-slider",
].join(",");

interface StippleCell {
  col: number;
  row: number;
  startTime: number;
  igniteAt: number;
  fadeInDuration: number;
  dissolveDuration: number;
  peakAlpha: number;
  useAccent: boolean;
}

/** Deterministic integer coordinate hash in [0, 1). */
function hashCell(col: number, row: number, seed: number): number {
  let n =
    Math.imul(col, 374761393) +
    Math.imul(row, 668265263) +
    Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Generates an organic, irregular stipple splash of ~65-90 scattered grid cells
 * with warped radial distance, dithered radial density, and independent lifecycles.
 */
function spawnStippleSplash(
  originCol: number,
  originRow: number,
  startTime: number,
  seed: number,
  viewW: number,
  viewH: number,
): StippleCell[] {
  const candidates: Array<StippleCell & { order: number }> = [];

  for (let dy = -MAX_RADIUS_CELLS; dy <= MAX_RADIUS_CELLS; dy++) {
    const row = originRow + dy;
    const py = row * CELL + 1;
    if (py + BLOCK_SIZE < 0 || py > viewH) continue;

    for (let dx = -MAX_RADIUS_CELLS; dx <= MAX_RADIUS_CELLS; dx++) {
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_RADIUS_CELLS) continue;

      const col = originCol + dx;
      const px = col * CELL + 1;
      if (px + BLOCK_SIZE < 0 || px > viewW) continue;

      const angle = Math.atan2(dy, dx);
      const noise = hashCell(col, row, seed);
      const warpedDist =
        dist + (noise - 0.5) * 4.5 + Math.sin(angle * 3 + seed) * 1.4;
      if (warpedDist > MAX_RADIUS_CELLS) continue;

      const safeWarped = Math.max(0, warpedDist);

      // Higher probability near the click (~60% within 4 cells), tapering smoothly to ~12% at 10-15 cells out.
      let probability: number;
      if (safeWarped <= 4) {
        probability = 0.6;
      } else {
        const taper = Math.min(1, (safeWarped - 4) / (MAX_RADIUS_CELLS - 4));
        probability = 0.12 + 0.48 * Math.pow(1 - taper, 1.85);
      }

      if (hashCell(col, row, seed + 5) > probability) continue;

      const igniteAt = safeWarped * 26 + hashCell(col, row, seed + 1) * 95;
      const dissolveDuration = 420 + hashCell(col, row, seed + 2) * 520;
      const radialFade = Math.max(0.12, 1 - safeWarped / 18);
      const peakAlpha =
        (0.22 + hashCell(col, row, seed + 3) * 0.24) * radialFade;

      candidates.push({
        col,
        row,
        startTime,
        igniteAt,
        fadeInDuration: FADE_IN_MS,
        dissolveDuration,
        peakAlpha,
        useAccent: hashCell(col, row, seed + 4) > 0.62,
        order: hashCell(col, row, seed + 6),
      });
    }
  }

  const targetCount =
    MIN_SPLASH_CELLS +
    Math.floor(
      hashCell(originCol, originRow, seed + 7) *
        (MAX_SPLASH_CELLS - MIN_SPLASH_CELLS + 1),
    );

  // Uniform deterministic thinning preserves the inner-dense / outer-sparse ratio while staying in ~65-90 cells.
  if (candidates.length > targetCount) {
    candidates.sort((a, b) => a.order - b.order);
    candidates.length = targetCount;
  }

  return candidates;
}

/**
 * Organic wave-triggered pixel stipple dissolve on non-clickable blank areas.
 * Dispatches 'koi:ripple-attract' so nearby ASCII koi swim smoothly toward the click.
 */
export function PixelRippleLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let isDark = readDomTheme() === "dark";
    let dpr = 1;
    let viewW = 0;
    let viewH = 0;
    let cells: StippleCell[] = [];
    let rafId = 0;
    let seedCounter = 1;
    let active = true;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = Math.max(window.innerWidth, document.documentElement.clientWidth, 1);
      viewH = Math.max(window.innerHeight, document.documentElement.clientHeight, 1);
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      if (!active) return;

      ctx.clearRect(0, 0, viewW, viewH);

      if (reducedMotion.matches) {
        cells = [];
        return;
      }

      const alive: StippleCell[] = [];
      const primaryRgb = isDark ? "200, 151, 101" : "75, 91, 176";
      const accentRgb = isDark ? "230, 190, 148" : "123, 140, 230";

      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const lifeElapsed = now - cell.startTime - cell.igniteAt;
        const totalLife = cell.fadeInDuration + cell.dissolveDuration;

        if (lifeElapsed >= totalLife) continue;
        alive.push(cell);

        if (lifeElapsed <= 0) continue;

        let alpha: number;
        if (lifeElapsed < cell.fadeInDuration) {
          const t = lifeElapsed / cell.fadeInDuration;
          alpha = cell.peakAlpha * easeOutCubic(t);
        } else {
          const t = (lifeElapsed - cell.fadeInDuration) / cell.dissolveDuration;
          const remain = 1 - t;
          alpha = cell.peakAlpha * remain * remain;
        }

        if (alpha < 0.01) continue;

        const px = cell.col * CELL + 1;
        const py = cell.row * CELL + 1;
        ctx.fillStyle = `rgba(${cell.useAccent ? accentRgb : primaryRgb}, ${alpha.toFixed(3)})`;
        ctx.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);
      }

      cells = alive;
      if (cells.length > 0) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (reducedMotion.matches || event.button !== 0) return;

      const selection = window.getSelection();
      if (selection && selection.toString().trim().length > 0) return;

      const target = event.target;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      const originCol = Math.round(event.clientX / CELL);
      const originRow = Math.round(event.clientY / CELL);
      const createdAt = performance.now();

      const splash = spawnStippleSplash(
        originCol,
        originRow,
        createdAt,
        seedCounter++,
        viewW,
        viewH,
      );
      cells.push(...splash);
      if (cells.length > MAX_ACTIVE_CELLS) {
        cells.splice(0, cells.length - MAX_ACTIVE_CELLS);
      }

      window.dispatchEvent(
        new CustomEvent("koi:ripple-attract", {
          detail: { x: event.clientX, y: event.clientY, createdAt },
        }),
      );
      ensureLoop();
    };

    const unsubscribeTheme = subscribeToTheme((next) => {
      isDark = next === "dark";
    });

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        cells = [];
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        ctx.clearRect(0, 0, viewW, viewH);
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(document.documentElement);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    reducedMotion.addEventListener("change", onMotionChange);

    return () => {
      active = false;
      unsubscribeTheme();
      resizeObserver.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
      }}
    />
  );
}
