"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const BLOCK_SIZE = CELL - 2; // 8px crisp square pixels with 2px gap
const RIPPLE_DURATION_MS = 1150;
const MAX_RADIUS_CELLS = 18; // ~180px radial reach so the thicker band clears the center cleanly
const RING_HALF_WIDTH = 3.65; // ~6.5 cells (~65px) visible active ring band thickness
const PEAK_ALPHA = 0.36;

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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Hollow grid-aligned pixel ripple ring with a fuller ~6.5-cell dithered band
 * on non-clickable blank areas. Dispatches 'koi:ripple-attract' so nearby ASCII
 * koi swim smoothly toward the ripple.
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

      for (let i = 0; i < ripples.length; i++) {
        const ripple = ripples[i];
        const elapsed = now - ripple.startTime;
        const progress = elapsed / RIPPLE_DURATION_MS;
        if (progress >= 1) continue;
        alive.push(ripple);

        const eased = easeOutCubic(Math.max(0, progress));
        const front = eased * MAX_RADIUS_CELLS;
        const envelope = Math.sin(Math.max(0, Math.min(1, progress)) * Math.PI);
        const bound = Math.ceil(front + RING_HALF_WIDTH + 1);

        for (let dy = -bound; dy <= bound; dy++) {
          const row = ripple.originRow + dy;
          const py = row * CELL + 1;
          if (py + BLOCK_SIZE < 0 || py > viewH) continue;

          for (let dx = -bound; dx <= bound; dx++) {
            const dist = Math.hypot(dx, dy);
            const col = ripple.originCol + dx;
            const px = col * CELL + 1;
            if (px + BLOCK_SIZE < 0 || px > viewW) continue;

            // Light organic radial jitter breaks up geometric circle edges on both leading and trailing fronts.
            const edgeNoise = hashCell(col, row, ripple.seed + 1) - 0.5;
            const warpedDist = dist + edgeNoise * 1.1;
            const band = Math.abs(warpedDist - front);
            if (band > RING_HALF_WIDTH) continue;

            const noise = hashCell(col, row, ripple.seed);
            const edgeFactor = band / RING_HALF_WIDTH;

            // Fuller core band with dithered stipple falloff along both inner and outer edges.
            const ringFalloff = Math.pow(1 - edgeFactor, 1.1);
            const dissolveEdge = 0.14 + progress * 0.44 + edgeFactor * 0.42;
            const dissolve = smoothstep(
              dissolveEdge - 0.18,
              dissolveEdge + 0.2,
              noise + 0.14,
            );

            // Preserve a clean hollow center as soon as the wave begins clearing outward.
            const innerClear = smoothstep(
              0,
              1.35,
              dist - Math.max(0, front - RING_HALF_WIDTH),
            );

            const alpha = Math.min(
              PEAK_ALPHA,
              ringFalloff * envelope * dissolve * innerClear * PEAK_ALPHA * 1.38,
            );
            if (alpha < 0.015) continue;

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

    const touchStarts = new Map<
      number,
      { startX: number; startY: number }
    >();

    const spawnRippleAt = (clientX: number, clientY: number) => {
      const originCol = Math.round(clientX / CELL);
      const originRow = Math.round(clientY / CELL);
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
          detail: { x: clientX, y: clientY, createdAt },
        }),
      );
      ensureLoop();
    };

    const isEligibleTarget = (target: EventTarget | null) => {
      const selection = window.getSelection();
      if (selection && selection.toString().trim().length > 0) return false;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) {
        return false;
      }
      return true;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (reducedMotion.matches) return;

      if (event.pointerType === "touch") {
        if (!isEligibleTarget(event.target)) return;
        touchStarts.set(event.pointerId, {
          startX: event.clientX,
          startY: event.clientY,
        });
        return;
      }

      if (event.button !== 0 || !isEligibleTarget(event.target)) return;
      spawnRippleAt(event.clientX, event.clientY);
    };

    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const start = touchStarts.get(event.pointerId);
      touchStarts.delete(event.pointerId);
      if (!start || reducedMotion.matches) return;

      const moved = Math.hypot(
        event.clientX - start.startX,
        event.clientY - start.startY,
      );
      if (moved >= 10 || !isEligibleTarget(event.target)) return;

      spawnRippleAt(event.clientX, event.clientY);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        touchStarts.delete(event.pointerId);
      }
    };

    const unsubscribeTheme = subscribeToTheme((next) => {
      isDark = next === "dark";
    });

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        ripples = [];
        touchStarts.clear();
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
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerCancel, { passive: true });
    reducedMotion.addEventListener("change", onMotionChange);

    return () => {
      active = false;
      unsubscribeTheme();
      resizeObserver.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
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
