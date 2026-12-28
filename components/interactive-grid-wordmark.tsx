"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

interface GridCell {
  gx: number;
  gy: number;
  x: number;
  y: number;
  coverage: number;
  energy: number;
  ox: number;
  oy: number;
  erode: boolean;
  seed: number;
}

export interface InteractiveGridWordmarkProps {
  text?: string;
  color?: string;
  cellSize?: number;
  className?: string;
}

export function InteractiveGridWordmark({
  text = "SOUMEN.",
  color = "#2B3A8C",
  cellSize = 9,
  className,
}: InteractiveGridWordmarkProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sizerRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const sizer = sizerRef.current;
    const canvas = canvasRef.current;
    if (!container || !sizer || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const preference = window.matchMedia(INTERACTIVE_QUERY);
    const rasterCanvas = document.createElement("canvas");
    const rasterCtx = rasterCanvas.getContext("2d", { willReadFrequently: true });
    if (!rasterCtx) return;

    let cells: GridCell[] = [];
    let width = 1;
    let height = 1;
    let dpr = 1;
    let font = "";
    let letterSpacing = "normal";
    let fontSize = 120;
    let baselineY = 100;
    let textX = 0;
    let step = cellSize;
    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let dirty = false;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;

    const drawStaticCrisp = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = font;
      if ("letterSpacing" in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          letterSpacing;
      }
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.fillText(text, width / 2, baselineY);
    };

    const buildMatrix = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      width = Math.ceil(rect.width);
      height = Math.ceil(rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Compute responsive cell size (~8-10px desktop, slightly finer on compact screens).
      step = width < 520 ? Math.max(5, Math.round(cellSize * 0.68)) : cellSize;

      const styles = getComputedStyle(sizer);
      fontSize = parseFloat(styles.fontSize);
      // Scale down smoothly if the wordmark would ever exceed the container width.
      const maxFitWidth = width * 0.94;
      letterSpacing = styles.letterSpacing || "normal";

      const probeFont = (size: number) =>
        `${styles.fontStyle} ${styles.fontWeight} ${size.toFixed(2)}px ${styles.fontFamily}`;

      rasterCtx.font = probeFont(fontSize);
      if ("letterSpacing" in rasterCtx) {
        (rasterCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          letterSpacing;
      }
      const rawMeasured = rasterCtx.measureText(text).width;
      if (rawMeasured > maxFitWidth && rawMeasured > 0) {
        fontSize = fontSize * (maxFitWidth / rawMeasured);
      }

      font = probeFont(fontSize);

      // Size canvas generously around cap-height so wordmark is vertically centered.
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      rasterCanvas.width = width;
      rasterCanvas.height = height;
      rasterCtx.setTransform(1, 0, 0, 1, 0, 0);
      rasterCtx.clearRect(0, 0, width, height);
      rasterCtx.font = font;
      if ("letterSpacing" in rasterCtx) {
        (rasterCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          letterSpacing;
      }
      rasterCtx.textBaseline = "alphabetic";
      rasterCtx.textAlign = "center";

      const m = rasterCtx.measureText("H");
      const capHeight =
        m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : fontSize * 0.72;
      baselineY = height / 2 + capHeight / 2;
      textX = width / 2;

      rasterCtx.fillStyle = color;
      rasterCtx.fillText(text, textX, baselineY);

      // Sample rasterized text into discrete square grid cells.
      const imgData = rasterCtx.getImageData(0, 0, width, height).data;
      const nextCells: GridCell[] = [];
      const cols = Math.ceil(width / step);
      const rows = Math.ceil(height / step);

      for (let gy = 0; gy < rows; gy++) {
        const pyStart = gy * step;
        const pyEnd = Math.min(height, pyStart + step);
        for (let gx = 0; gx < cols; gx++) {
          const pxStart = gx * step;
          const pxEnd = Math.min(width, pxStart + step);

          let alphaSum = 0;
          let count = 0;
          // Sample up to 3x3 points inside each square cell for crisp silhouette fidelity.
          for (let sy = pyStart; sy < pyEnd; sy += Math.max(1, Math.floor(step / 3))) {
            for (let sx = pxStart; sx < pxEnd; sx += Math.max(1, Math.floor(step / 3))) {
              alphaSum += imgData[(sy * width + sx) * 4 + 3];
              count++;
            }
          }
          const avg = count > 0 ? alphaSum / (count * 255) : 0;
          if (avg < 0.22) continue;

          // Deterministic hash for crisp stair-stepped erosion pattern.
          const seed = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
          nextCells.push({
            gx,
            gy,
            x: pxStart,
            y: pyStart,
            coverage: avg,
            energy: 0,
            ox: 0,
            oy: 0,
            erode: seed > 0.42,
            seed,
          });
        }
      }

      cells = nextCells;
      dirty = false;
      drawStaticCrisp();
    };

    const drawGridFrame = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      // Fast snap-back (~350-450ms) so displaced blocks lock crisply into place.
      const decayRate = 6.2;
      const factor = Math.exp(-decayRate * dt);
      let remaining = 0;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;

      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (c.energy > 0.015) {
          c.energy *= factor;
          c.ox *= factor;
          c.oy *= factor;
          remaining++;
        } else if (c.energy > 0) {
          c.energy = 0;
          c.ox = 0;
          c.oy = 0;
        }

        if (c.energy <= 0) {
          ctx.fillRect(c.x, c.y, step + 0.35, step + 0.35);
          continue;
        }

        // Quantized stair-stepped displacement & crisp geometric cutouts (no blur).
        const qx = Math.round(c.ox / step) * step;
        const qy = Math.round(c.oy / step) * step;

        if (c.erode && c.energy > 0.52) {
          // Crisp empty cutout block on high-energy hit.
          continue;
        }

        const scaleStep =
          c.energy > 0.72
            ? 0.45
            : c.energy > 0.42
              ? 0.68
              : c.energy > 0.18
                ? 0.85
                : 1;
        const size = step * scaleStep;
        const inset = (step - size) / 2;

        // Slight periwinkle flash on active stepped edges for tactile craft.
        if (c.energy > 0.58 && c.seed > 0.62) {
          ctx.fillStyle = "#5B6FD6";
          ctx.fillRect(c.x + qx + inset, c.y + qy + inset, size, size);
          ctx.fillStyle = color;
        } else {
          ctx.fillRect(c.x + qx + inset, c.y + qy + inset, size, size);
        }
      }

      if (remaining === 0) {
        prevTime = 0;
        dirty = false;
        drawStaticCrisp();
        return;
      }

      rafId = window.requestAnimationFrame(drawGridFrame);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(drawGridFrame);
      }
    };

    let lastPointer: { x: number; y: number } | null = null;

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = container.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;

      const vx = lastPointer ? px - lastPointer.x : 0;
      const vy = lastPointer ? py - lastPointer.y : 0;
      lastPointer = { x: px, y: py };

      const influence = Math.max(step * 6.5, 58);
      const influenceSq = influence * influence;

      let touched = false;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        const cx = c.x + step / 2;
        const cy = c.y + step / 2;
        const dx = cx - px;
        const dy = cy - py;
        const dSq = dx * dx + dy * dy;
        if (dSq > influenceSq) continue;

        const dist = Math.sqrt(dSq);
        const falloff = 1 - dist / influence;
        const impulse = Math.max(c.energy, falloff * 1.15);
        c.energy = Math.min(1, impulse);

        // Stair-stepped shift away from cursor & slightly along sweep velocity.
        const pushDirX = dist > 0.5 ? dx / dist : 0;
        const pushDirY = dist > 0.5 ? dy / dist : -1;
        const shiftAmp = step * (1.2 + c.seed * 1.6) * falloff;
        c.ox = Math.max(-step * 3, Math.min(step * 3, pushDirX * shiftAmp + vx * 0.25));
        c.oy = Math.max(-step * 3, Math.min(step * 3, pushDirY * shiftAmp + vy * 0.25));
        touched = true;
      }

      if (touched || dirty) {
        dirty = true;
        ensureLoop();
      }
    };

    const handlePointerLeave = () => {
      lastPointer = null;
    };

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      lastPointer = null;
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      stop();

      buildMatrix();
      void document.fonts.ready.then(() => {
        if (active) buildMatrix();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active) {
          stop();
          buildMatrix();
        }
      });
      resizeObserver.observe(container);

      if (!preference.matches) return;

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      container.addEventListener("pointermove", handlePointerMove, opts);
      container.addEventListener("pointerenter", handlePointerMove, opts);
      container.addEventListener("pointerleave", handlePointerLeave, opts);
      container.addEventListener("pointercancel", handlePointerLeave, opts);
    };

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      listeners?.abort();
      resizeObserver?.disconnect();
      preference.removeEventListener("change", setup);
      stop();
    };
  }, [cellSize, color, text]);

  return (
    <div
      ref={containerRef}
      className={className ? `grid-wordmark ${className}` : "grid-wordmark"}
      role="img"
      aria-label={text}
    >
      {/* Hidden responsive sizing ruler for exact Clash Display font metrics */}
      <span ref={sizerRef} className="grid-wordmark-sizer" aria-hidden="true">
        {text}
      </span>
      <canvas ref={canvasRef} className="grid-wordmark-canvas" aria-hidden="true" />
    </div>
  );
}
