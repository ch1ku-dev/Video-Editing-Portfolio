"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const BLOCK_SIZE = CELL - 2; // 8px square pixels aligned to 10px ASCII koi grid
const RIPPLE_DURATION_MS = 700;
const MAX_RADIUS_CELLS = 9.5; // ~95px radial reach
const RING_THICKNESS = 2.6;
const PEAK_ALPHA = 0.24;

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
  "[tabindex]",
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
  let n = Math.imul(col, 374761393) + Math.imul(row, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Lightweight grid-aligned pixel ripple dissolve on non-clickable canvas clicks.
 * Shares the 10px grid pitch of UnifiedAsciiBackground without altering the koi loop.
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
      viewW = window.innerWidth;
      viewH = window.innerHeight;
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

      for (let i = 0; i < ripples.length; i++) {
        const ripple = ripples[i];
        const elapsed = now - ripple.startTime;
        const progress = elapsed / RIPPLE_DURATION_MS;
        if (progress >= 1) continue;
        alive.push(ripple);

        const eased = easeOutCubic(Math.max(0, progress));
        const front = eased * MAX_RADIUS_CELLS;
        const globalFade = 1 - eased;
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
            // Organic pixel-dissolve threshold: cells drop out smoothly as the wave fades.
            const threshold = 0.22 + progress * 0.62;
            if (noise < threshold) continue;

            const ringProfile = 1 - band / RING_THICKNESS;
            const jitter = 0.55 + (noise - threshold) / Math.max(1 - threshold, 0.01) * 0.45;
            const alpha = Math.min(
              PEAK_ALPHA,
              ringProfile * ringProfile * globalFade * jitter * PEAK_ALPHA * 1.45,
            );
            if (alpha < 0.012) continue;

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

      ripples.push({
        originCol,
        originRow,
        startTime: performance.now(),
        seed: seedCounter++,
      });
      // Keep active ripple count bounded during rapid clicking.
      if (ripples.length > 6) ripples.shift();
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
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    reducedMotion.addEventListener("change", onMotionChange);

    return () => {
      active = false;
      unsubscribeTheme();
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
        zIndex: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
}
