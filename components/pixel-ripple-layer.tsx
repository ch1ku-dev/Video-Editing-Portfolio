"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const BLOCK_SIZE = CELL - 2; // 8px crisp square pixels with 2px gap
const RIPPLE_DURATION_MS = 850;
const MAX_RADIUS_CELLS = 15; // ~150px radial reach
const RING_THICKNESS = 4.2;
const PEAK_ALPHA = 0.5;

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

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Grid-aligned pixel ripple dissolve triggered by clicking non-clickable blank areas.
 * Renders at z-index 1 (above page backgrounds/grid, pointer-events: none) without
 * touching the ASCII koi animation or custom cursor.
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
      const accentRgb = isDark ? "235, 195, 150" : "110, 128, 226";

      for (let i = 0; i < ripples.length; i++) {
        const ripple = ripples[i];
        const elapsed = now - ripple.startTime;
        const progress = elapsed / RIPPLE_DURATION_MS;
        if (progress >= 1) continue;
        alive.push(ripple);

        const eased = easeOutCubic(Math.max(0, progress));
        const front = eased * MAX_RADIUS_CELLS;
        const globalFade = Math.pow(1 - progress, 1.35);
        const bound = Math.ceil(front + RING_THICKNESS);

        for (let dy = -bound; dy <= bound; dy++) {
          const row = ripple.originRow + dy;
          const py = row * CELL + 1;
          if (py + BLOCK_SIZE < 0 || py > viewH) continue;

          for (let dx = -bound; dx <= bound; dx++) {
            const dist = Math.hypot(dx, dy);
            const band = Math.abs(dist - front);
            if (band > RING_THICKNESS) continue;

            const col = ripple.originCol + dx;
            const px = col * CELL + 1;
            if (px + BLOCK_SIZE < 0 || px > viewW) continue;

            const noise = hashCell(col, row, ripple.seed);
            // Wide trailing dissolve: inner ring edge breaks into scattered pixels as wave fades.
            const edgeFactor = band / RING_THICKNESS;
            const threshold = 0.08 + progress * 0.56 + edgeFactor * 0.24;
            if (noise < threshold) continue;

            const ringProfile = 1 - edgeFactor;
            const shimmer =
              0.62 +
              ((noise - threshold) / Math.max(1 - threshold, 0.01)) * 0.38;
            const alpha = Math.min(
              PEAK_ALPHA,
              ringProfile * globalFade * shimmer * PEAK_ALPHA * 1.4,
            );
            if (alpha < 0.018) continue;

            const useAccent = (col * 3 + row * 7 + ripple.seed) % 3 === 0;
            ctx.fillStyle = `rgba(${useAccent ? accentRgb : primaryRgb}, ${alpha.toFixed(3)})`;
            ctx.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);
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
