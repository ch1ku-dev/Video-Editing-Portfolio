"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const INFLUENCE_RADIUS = 84;
const MAX_STEP_SHIFT = 4; // Max displacement in discrete 6px steps (24px).
const SPRING_OMEGA = 18.5; // Smoothly settles within ~300ms.
const SPRING_ZETA = 0.94; // Crisp snap-back with no jittery oscillation.

interface GridBand {
  /** Axis coordinate (row Y for horizontal shear, col X for vertical shear). */
  pos: number;
  /** Localized center & half-span along the cross axis (tracked from cursor path). */
  center: number;
  halfSpan: number;
  ox: number;
  vx: number;
  active: boolean;
}

export interface InteractiveGridWordmarkProps {
  text?: string;
  color?: string;
  cellSize?: number;
  className?: string;
}

function renderRasterLayer(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  dpr: number,
  font: string,
  letterSpacing: string,
  text: string,
  fill: string,
  baselineY: number,
) {
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = font;
  if ("letterSpacing" in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      letterSpacing;
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = fill;
  ctx.fillText(text, width / 2, baselineY);
}

export function InteractiveGridWordmark({
  text = "SOUMEN.",
  color = "#2B3A8C",
  cellSize = 6,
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

    // Full high-DPI vector rasters: base deep indigo + cohesive stepped-shift tints.
    const crispCanvas = document.createElement("canvas");
    const midCanvas = document.createElement("canvas");
    const accentCanvas = document.createElement("canvas");
    const probeCanvas = document.createElement("canvas");
    const probeCtx = probeCanvas.getContext("2d");
    if (!probeCtx) return;

    let rows: GridBand[] = [];
    let activeRowIndices: number[] = [];
    const activeRowSet = new Set<number>();

    let width = 1;
    let height = 1;
    let dpr = 1;
    let step = cellSize;
    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;

    let lastPointer: { x: number; y: number; time: number } | null = null;
    let smoothDirX = 1;

    const drawFullCrisp = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(crispCanvas, 0, 0, width, height);
    };

    const buildLayout = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      width = Math.ceil(rect.width);
      height = Math.ceil(rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      step = Math.max(4, Math.round(cellSize));

      const styles = getComputedStyle(sizer);
      let fontSize = parseFloat(styles.fontSize);
      const letterSpacing = styles.letterSpacing || "normal";
      const maxFitWidth = width * 0.94;

      const makeFont = (size: number) =>
        `${styles.fontStyle} ${styles.fontWeight} ${size.toFixed(2)}px ${styles.fontFamily}`;

      probeCtx.font = makeFont(fontSize);
      if ("letterSpacing" in probeCtx) {
        (probeCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          letterSpacing;
      }
      const measuredW = probeCtx.measureText(text).width;
      if (measuredW > maxFitWidth && measuredW > 0) {
        fontSize *= maxFitWidth / measuredW;
      }

      const font = makeFont(fontSize);
      probeCtx.font = font;
      if ("letterSpacing" in probeCtx) {
        (probeCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          letterSpacing;
      }
      const capMetrics = probeCtx.measureText("H");
      const capHeight =
        capMetrics.actualBoundingBoxAscent > 0
          ? capMetrics.actualBoundingBoxAscent
          : fontSize * 0.72;
      const baselineY = height / 2 + capHeight / 2;

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      renderRasterLayer(crispCanvas, width, height, dpr, font, letterSpacing, text, color, baselineY);
      renderRasterLayer(midCanvas, width, height, dpr, font, letterSpacing, text, "#465AC4", baselineY);
      renderRasterLayer(accentCanvas, width, height, dpr, font, letterSpacing, text, "#7091E6", baselineY);

      const rowCount = Math.ceil(height / step);
      rows = Array.from({ length: rowCount }, (_, gy) => ({
        pos: gy * step,
        center: 0,
        halfSpan: 0,
        ox: 0,
        vx: 0,
        active: false,
      }));
      activeRowIndices = [];
      activeRowSet.clear();
      drawFullCrisp();
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.04) : 1 / 60;
      prevTime = now;

      // Pass 1: Keep the entire SOUMEN. wordmark at 100% razor-sharp high-DPI vector quality.
      drawFullCrisp();

      const omegaSq = SPRING_OMEGA * SPRING_OMEGA;
      const damping = 2 * SPRING_ZETA * SPRING_OMEGA;

      const moved: Array<{ band: GridBand; qx: number; sliceX: number; sliceW: number; steps: number }> = [];
      let writeIdx = 0;

      for (let i = 0; i < activeRowIndices.length; i++) {
        const idx = activeRowIndices[i];
        const band = rows[idx];

        // Smooth critically-damped spring snap-back to exact original vector alignment.
        const ax = -omegaSq * band.ox - damping * band.vx;
        band.vx += ax * dt;
        band.ox += band.vx * dt;

        const qx = Math.round(band.ox / step) * step;
        const settled =
          Math.abs(band.ox) < 0.25 && Math.abs(band.vx) < 2;

        if (settled) {
          band.ox = 0;
          band.vx = 0;
          band.halfSpan = 0;
          band.active = false;
          activeRowSet.delete(idx);
          continue;
        }

        activeRowIndices[writeIdx++] = idx;
        if (qx !== 0 && band.halfSpan > 0) {
          // Quantize horizontal slice boundaries strictly to the 6px grid for clean architectural edges.
          const rawStart = Math.max(0, band.center - band.halfSpan);
          const rawEnd = Math.min(width, band.center + band.halfSpan);
          const sliceX = Math.floor(rawStart / step) * step;
          const sliceEnd = Math.ceil(rawEnd / step) * step;
          const sliceW = Math.max(step, sliceEnd - sliceX);
          moved.push({
            band,
            qx,
            sliceX,
            sliceW,
            steps: Math.abs(qx) / step,
          });
        }
      }
      activeRowIndices.length = writeIdx;

      // Pass 2: Carve clean rectangular stair-stepped cutouts ONLY inside the localized slice.
      for (let i = 0; i < moved.length; i++) {
        const { band, sliceX, sliceW } = moved[i];
        ctx.clearRect(sliceX, band.pos, sliceW, step);
      }

      // Pass 3: Redraw the intact high-DPI raster slice shifted in exact 6px increments.
      // Stepped indigo -> periwinkle tint marks displacement without any random static/confetti.
      const srcH = step * dpr;
      for (let i = 0; i < moved.length; i++) {
        const { band, qx, sliceX, sliceW, steps } = moved[i];
        const source =
          steps >= 2.5 ? accentCanvas : steps >= 1.5 ? midCanvas : crispCanvas;

        // Paint a crisp trailing sliver if the slice shifted away from adjacent untouched ink.
        ctx.drawImage(
          source,
          sliceX * dpr,
          band.pos * dpr,
          sliceW * dpr,
          srcH,
          sliceX + qx,
          band.pos,
          sliceW,
          step,
        );
      }

      // Zero-idle-cost: halt RAF completely once every slice snaps back to rest.
      if (activeRowIndices.length === 0) {
        prevTime = 0;
        drawFullCrisp();
        return;
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const activateRow = (idx: number) => {
      if (!activeRowSet.has(idx)) {
        activeRowSet.add(idx);
        activeRowIndices.push(idx);
        rows[idx].active = true;
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = container.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const now = performance.now();

      let rawDx = 0;
      let speed = 0;
      const startX = lastPointer ? lastPointer.x : px;
      const startY = lastPointer ? lastPointer.y : py;
      if (lastPointer) {
        rawDx = px - lastPointer.x;
        const rawDy = py - lastPointer.y;
        const dt = Math.max((now - lastPointer.time) / 1000, 0.008);
        speed = Math.hypot(rawDx, rawDy) / dt;
      }
      lastPointer = { x: px, y: py, time: now };

      if (Math.abs(rawDx) > 0.5) {
        const dir = rawDx >= 0 ? 1 : -1;
        smoothDirX = smoothDirX * 0.5 + dir * 0.5;
      }
      const pushSign = smoothDirX >= 0 ? 1 : -1;

      const maxShiftPx = step * MAX_STEP_SHIFT;
      const velBoost = Math.min(1, 0.58 + speed / 1050);
      const samples =
        lastPointer && Math.hypot(px - startX, py - startY) > 20
          ? Math.min(5, Math.ceil(Math.hypot(px - startX, py - startY) / 20))
          : 1;

      let touched = false;
      for (let s = 1; s <= samples; s++) {
        const t = s / samples;
        const sx = startX + (px - startX) * t;
        const sy = startY + (py - startY) * t;

        const minRow = Math.max(0, Math.floor((sy - INFLUENCE_RADIUS) / step));
        const maxRow = Math.min(
          rows.length - 1,
          Math.ceil((sy + INFLUENCE_RADIUS) / step),
        );

        for (let r = minRow; r <= maxRow; r++) {
          const band = rows[r];
          const bandCenterY = band.pos + step / 2;
          const dy = Math.abs(bandCenterY - sy);
          if (dy > INFLUENCE_RADIUS) continue;

          // Smooth circular/elliptical falloff creates clean stepped silhouette contours.
          const normY = dy / INFLUENCE_RADIUS;
          const falloff = Math.pow(1 - normY, 1.12);
          const halfSpan = Math.sqrt(Math.max(0, 1 - normY * normY)) * INFLUENCE_RADIUS;

          const targetOx = pushSign * maxShiftPx * falloff * velBoost;
          const blend = 0.65 / samples;
          band.ox = Math.max(
            -maxShiftPx,
            Math.min(maxShiftPx, band.ox + (targetOx - band.ox) * blend),
          );

          // Blend localized horizontal slice window smoothly along the cursor path.
          if (band.halfSpan <= 0) {
            band.center = sx;
            band.halfSpan = halfSpan;
          } else {
            const curLeft = Math.min(band.center - band.halfSpan, sx - halfSpan);
            const curRight = Math.max(band.center + band.halfSpan, sx + halfSpan);
            // Keep slice strictly localized near the cursor while sweeping.
            const maxHalf = INFLUENCE_RADIUS * 1.18;
            const newCenter = (curLeft + curRight) / 2;
            band.center = newCenter * 0.45 + sx * 0.55;
            band.halfSpan = Math.min(maxHalf, Math.max(halfSpan, (curRight - curLeft) / 2));
          }

          band.vx += (pushSign * falloff * Math.min(180, speed * 0.12)) / samples;
          activateRow(r);
          touched = true;
        }
      }

      if (touched) ensureLoop();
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

      buildLayout();
      void document.fonts.ready.then(() => {
        if (active) buildLayout();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active) {
          stop();
          buildLayout();
        }
      });
      resizeObserver.observe(container);

      if (!preference.matches) return;

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      container.addEventListener("pointerenter", handlePointerMove, opts);
      container.addEventListener("pointermove", handlePointerMove, opts);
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
      <span ref={sizerRef} className="grid-wordmark-sizer" aria-hidden="true">
        {text}
      </span>
      <canvas ref={canvasRef} className="grid-wordmark-canvas" aria-hidden="true" />
    </div>
  );
}
