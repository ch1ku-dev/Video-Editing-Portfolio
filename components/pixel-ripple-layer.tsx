"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const BASE_BLOCK = CELL - 2; // 8px square max inside 10px ASCII koi grid
const RIPPLE_DURATION_MS = 1650;
const MAX_CELL_DELAY_MS = 140;
const MAX_RADIUS_CELLS = 26; // ~260px radial reach
const RING_WIDTH_CELLS = 7.5;
const GAUSSIAN_SIGMA = 4.2;
const PEAK_ALPHA = 0.38;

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

interface PixelRipple {
  originCol: number;
  originRow: number;
  startTime: number;
  seed: number;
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

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Fluid grid-aligned pixel ripple dissolve triggered by clicking non-clickable blank areas.
 * Broadcasts 'koi:ripple-attract' so nearby ASCII koi smoothly swim toward the ripple.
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
    let ripples: PixelRipple[] = [];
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
        ripples = [];
        return;
      }

      const alive: PixelRipple[] = [];
      const primaryRgb = isDark ? "200, 151, 101" : "75, 91, 176";
      const accentRgb = isDark ? "230, 190, 148" : "123, 140, 230";
      const totalLifetime = RIPPLE_DURATION_MS + MAX_CELL_DELAY_MS;
      const twoSigmaSq = 2 * GAUSSIAN_SIGMA * GAUSSIAN_SIGMA;

      for (let i = 0; i < ripples.length; i++) {
        const ripple = ripples[i];
        const rawElapsed = now - ripple.startTime;
        if (rawElapsed >= totalLifetime) continue;
        alive.push(ripple);

        const globalProgress = Math.max(0, Math.min(1, rawElapsed / RIPPLE_DURATION_MS));
        const maxBound = Math.min(
          MAX_RADIUS_CELLS,
          Math.ceil(easeOutQuart(globalProgress) * MAX_RADIUS_CELLS + RING_WIDTH_CELLS),
        );

        for (let dy = -maxBound; dy <= maxBound; dy++) {
          const row = ripple.originRow + dy;
          const cellTop = row * CELL;
          if (cellTop + CELL < 0 || cellTop > viewH) continue;

          for (let dx = -maxBound; dx <= maxBound; dx++) {
            const dist = Math.hypot(dx, dy);
            if (dist >= MAX_RADIUS_CELLS) continue;

            const col = ripple.originCol + dx;
            const cellLeft = col * CELL;
            if (cellLeft + CELL < 0 || cellLeft > viewW) continue;

            const noise = hashCell(col, row, ripple.seed);
            const cellDelay = noise * MAX_CELL_DELAY_MS;
            const localElapsed = rawElapsed - cellDelay;
            if (localElapsed <= 0 || localElapsed >= RIPPLE_DURATION_MS) continue;

            const localProgress = localElapsed / RIPPLE_DURATION_MS;
            const currentRadius = easeOutQuart(localProgress) * MAX_RADIUS_CELLS;

            // Smooth Gaussian wavefront so each cell fades in & out fluidly.
            const delta = dist - currentRadius;
            if (Math.abs(delta) > RING_WIDTH_CELLS * 1.45) continue;
            const wave = Math.exp(-(delta * delta) / twoSigmaSq);

            // Soft radial feather so outer perimeter evaporates to zero with no hard ring.
            const radialFeather = Math.pow(
              Math.max(0, 1 - dist / MAX_RADIUS_CELLS),
              1.65,
            );

            // Smooth continuous dissolve instead of abrupt binary hash cutoff.
            const dissolveEdge = 0.06 + localProgress * 0.68;
            const dissolve = smoothstep(dissolveEdge - 0.24, dissolveEdge + 0.28, noise + 0.22);

            // Smooth global temporal fade-in & lingering decay.
            const temporalFade =
              smoothstep(0, 0.1, localProgress) * Math.pow(1 - localProgress, 1.35);

            const intensity = wave * radialFeather * dissolve * temporalFade;
            const alpha = Math.min(PEAK_ALPHA, intensity * PEAK_ALPHA * 1.55);
            if (alpha < 0.01) continue;

            // Gentle droplet scale bloom centered within each grid cell.
            const normIntensity = Math.min(1, intensity * 1.5);
            const size = BASE_BLOCK * (0.45 + 0.55 * normIntensity);
            const offset = (CELL - size) * 0.5;

            const useAccent = (col * 3 + row * 7 + ripple.seed) % 3 === 0;
            ctx.fillStyle = `rgba(${useAccent ? accentRgb : primaryRgb}, ${alpha.toFixed(3)})`;
            ctx.fillRect(cellLeft + offset, cellTop + offset, size, size);
          }
        }
      }

      ripples = alive;
      if (ripples.length > 0) {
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

      ripples.push({
        originCol,
        originRow,
        startTime: createdAt,
        seed: seedCounter++,
      });
      if (ripples.length > 6) ripples.shift();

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
        ripples = [];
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
