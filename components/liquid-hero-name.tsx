"use client";

import { useEffect, useRef } from "react";

const HOVER_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const BLOB_LIFE_SECONDS = 0.75;
const OUTER_HIT_MARGIN = 16;
const META_LOW = 92;
const META_HIGH = 122;

interface Blob {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  radius: number;
  wobble: number;
}

interface TextMetricsBox {
  width: number;
  height: number;
  dpr: number;
  baselineY: number;
  textX: number;
  capHeight: number;
  font: string;
  letterSpacing: string;
}

function measureTextBox(
  host: HTMLElement,
  textNode: Text,
  dpr: number,
): TextMetricsBox | null {
  const hostRect = host.getBoundingClientRect();
  if (hostRect.width <= 0 || hostRect.height <= 0) return null;

  const styles = getComputedStyle(host);
  const font = `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;
  const letterSpacing = styles.letterSpacing || "normal";

  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return null;
  probe.font = font;
  if ("letterSpacing" in probe) {
    (probe as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      letterSpacing;
  }

  const range = document.createRange();
  range.selectNodeContents(textNode);
  const textRect = range.getBoundingClientRect();

  const capMetrics = probe.measureText("H");
  const capHeight =
    capMetrics.actualBoundingBoxAscent > 0
      ? capMetrics.actualBoundingBoxAscent
      : parseFloat(styles.fontSize) * 0.72;

  // Read the browser's exact CSS alphabetic baseline (0px error across fonts & line-heights).
  const probeSpan = document.createElement("span");
  probeSpan.style.cssText =
    "display:inline-block;width:0;height:0;padding:0;margin:0;border:0;vertical-align:baseline;";
  host.insertBefore(probeSpan, textNode.nextSibling);
  const probeRect = probeSpan.getBoundingClientRect();
  probeSpan.remove();

  const baselineY = probeRect.bottom - hostRect.top;
  const relativeLeft = textRect.left - hostRect.left;

  return {
    width: Math.ceil(hostRect.width),
    height: Math.ceil(hostRect.height),
    dpr,
    baselineY,
    textX: relativeLeft,
    capHeight,
    font,
    letterSpacing,
  };
}

function drawTextMask(
  canvas: HTMLCanvasElement,
  box: TextMetricsBox,
  text: string,
) {
  canvas.width = Math.max(1, Math.round(box.width * box.dpr));
  canvas.height = Math.max(1, Math.round(box.height * box.dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
  ctx.clearRect(0, 0, box.width, box.height);
  ctx.font = box.font;
  if ("letterSpacing" in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      box.letterSpacing;
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, box.textX, box.baselineY);
}

export function LiquidHeroName() {
  const wordRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const word = wordRef.current;
    const canvas = canvasRef.current;
    if (!word || !canvas) return;

    const textNode = word.firstChild;
    const hero = word.closest<HTMLElement>(".studio-hero");
    if (!(textNode instanceof Text) || !hero) return;

    const displayCtx = canvas.getContext("2d");
    if (!displayCtx) return;

    const preference = window.matchMedia(HOVER_QUERY);
    const textCanvas = document.createElement("canvas");
    const metaCanvas = document.createElement("canvas");
    const metaCtx = metaCanvas.getContext("2d", { willReadFrequently: true });
    if (!metaCtx) return;

    // Pre-bake a soft quadratic-falloff metaball sprite for ultra-fast GPU-free stamping.
    const spriteSize = 128;
    const sprite = document.createElement("canvas");
    sprite.width = spriteSize;
    sprite.height = spriteSize;
    const spriteCtx = sprite.getContext("2d");
    if (!spriteCtx) return;
    const half = spriteSize / 2;
    const spriteImg = spriteCtx.createImageData(spriteSize, spriteSize);
    for (let py = 0; py < spriteSize; py++) {
      for (let px = 0; px < spriteSize; px++) {
        const dx = (px + 0.5 - half) / half;
        const dy = (py + 0.5 - half) / half;
        const r2 = dx * dx + dy * dy;
        const falloff = r2 >= 1 ? 0 : (1 - r2) * (1 - r2);
        const idx = (py * spriteSize + px) * 4;
        spriteImg.data[idx] = 255;
        spriteImg.data[idx + 1] = 255;
        spriteImg.data[idx + 2] = 255;
        spriteImg.data[idx + 3] = Math.round(falloff * 255);
      }
    }
    spriteCtx.putImageData(spriteImg, 0, 0);

    let box: TextMetricsBox | null = null;
    let metaScale = 0.5;
    let metaW = 1;
    let metaH = 1;
    let blobs: Blob[] = [];
    let rafId = 0;
    let prevTime = 0;
    let lastSpawn: { x: number; y: number } | null = null;
    let headX = 0;
    let headY = 0;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let active = true;

    const clearDisplay = () => {
      if (box) {
        displayCtx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
        displayCtx.clearRect(0, 0, box.width, box.height);
      } else {
        displayCtx.clearRect(0, 0, canvas.width, canvas.height);
      }
      canvas.style.opacity = "0";
    };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextBox = measureTextBox(word, textNode, dpr);
      if (!nextBox) return;
      box = nextBox;

      canvas.width = Math.max(1, Math.round(box.width * box.dpr));
      canvas.height = Math.max(1, Math.round(box.height * box.dpr));
      canvas.style.width = `${box.width}px`;
      canvas.style.height = `${box.height}px`;

      drawTextMask(textCanvas, box, textNode.data);

      // Keep metaball field crisp yet ultra-fast (~0.2ms threshold pass).
      metaScale = box.width > 420 ? 0.5 : 0.65;
      metaW = Math.max(1, Math.round(box.width * metaScale));
      metaH = Math.max(1, Math.round(box.height * metaScale));
      metaCanvas.width = metaW;
      metaCanvas.height = metaH;
    };

    const spawnBlob = (x: number, y: number, vx: number, vy: number, radiusScale = 1) => {
      if (!box) return;
      // Bold, substantial fluid ribbon: diameter ~55–65% of cap-height.
      const baseRadius = box.capHeight * 0.56 * radiusScale;
      blobs.push({
        x,
        y,
        vx: vx * 0.06,
        vy: vy * 0.06,
        age: 0,
        life: BLOB_LIFE_SECONDS * (0.9 + Math.random() * 0.2),
        radius: baseRadius,
        wobble: Math.random() * Math.PI * 2,
      });
      if (blobs.length > 72) {
        blobs.splice(0, blobs.length - 72);
      }
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!box || !active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      // Advance physics & decay older trail nodes.
      let writeIndex = 0;
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        b.age += dt;
        if (b.age >= b.life) continue;
        // Viscous drag + gentle organic drift so tail pinches naturally into droplets.
        b.vx *= Math.exp(-5.5 * dt);
        b.vy *= Math.exp(-5.5 * dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt + Math.sin(b.age * 7 + b.wobble) * 2.5 * dt;
        blobs[writeIndex++] = b;
      }
      blobs.length = writeIndex;

      // Zero-idle-cost: halt RAF completely once all blobs have decayed.
      if (blobs.length === 0) {
        prevTime = 0;
        lastSpawn = null;
        clearDisplay();
        return;
      }

      // 1. Accumulate smooth metaball potential field on low-res buffer.
      metaCtx.globalCompositeOperation = "source-over";
      metaCtx.clearRect(0, 0, metaW, metaH);
      metaCtx.globalCompositeOperation = "lighter";

      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const t = b.age / b.life;
        // Soft swell on entry, smooth pinch-off decay over ~750ms.
        const entry = t < 0.12 ? 0.82 + (t / 0.12) * 0.24 : 1.06;
        const decay = Math.pow(1 - t, 1.18);
        const r = b.radius * entry * decay * metaScale;
        if (r < 2) continue;

        const drawSize = r * 2.35;
        metaCtx.globalAlpha = Math.max(0, Math.min(1, (1 - t * 0.65) * 0.96));
        metaCtx.drawImage(
          sprite,
          b.x * metaScale - drawSize / 2,
          b.y * metaScale - drawSize / 2,
          drawSize,
          drawSize,
        );
      }

      metaCtx.globalAlpha = 1;
      metaCtx.globalCompositeOperation = "source-over";

      // 2. Smoothstep alpha-threshold creates crisp gooey metaballs & droplet pinch-off.
      const img = metaCtx.getImageData(0, 0, metaW, metaH);
      const data = img.data;
      const span = META_HIGH - META_LOW;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a <= META_LOW) {
          data[i + 3] = 0;
        } else if (a >= META_HIGH) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
          data[i + 3] = 255;
        } else {
          const n = (a - META_LOW) / span;
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
          data[i + 3] = Math.round(n * n * (3 - 2 * n) * 255);
        }
      }
      metaCtx.putImageData(img, 0, 0);

      // 3. Paint glossy liquid-metal / periwinkle gradient strictly inside the blobs & text.
      displayCtx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
      displayCtx.clearRect(0, 0, box.width, box.height);
      displayCtx.globalCompositeOperation = "source-over";
      displayCtx.drawImage(metaCanvas, 0, 0, box.width, box.height);

      displayCtx.globalCompositeOperation = "source-in";
      const grad = displayCtx.createLinearGradient(0, 0, box.width, box.height);
      grad.addColorStop(0, "#E0E7FF");
      grad.addColorStop(0.32, "#A5B4FC");
      grad.addColorStop(0.62, "#818CF8");
      grad.addColorStop(1, "#4F46E5");
      displayCtx.fillStyle = grad;
      displayCtx.fillRect(0, 0, box.width, box.height);

      // Subtle directional specular sheen following the fluid head.
      const sheenRadius = box.capHeight * 1.25;
      const sheen = displayCtx.createRadialGradient(
        headX - box.capHeight * 0.16,
        headY - box.capHeight * 0.2,
        0,
        headX,
        headY,
        sheenRadius,
      );
      sheen.addColorStop(0, "rgba(255, 255, 255, 0.88)");
      sheen.addColorStop(0.38, "rgba(224, 231, 255, 0.42)");
      sheen.addColorStop(1, "rgba(129, 140, 248, 0)");
      displayCtx.fillStyle = sheen;
      displayCtx.fillRect(0, 0, box.width, box.height);

      // 4. Strictly clip inside the exact Soumen letterforms.
      displayCtx.globalCompositeOperation = "destination-in";
      displayCtx.drawImage(textCanvas, 0, 0, box.width, box.height);
      displayCtx.globalCompositeOperation = "source-over";

      canvas.style.opacity = "1";
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        event.buttons ||
        (event.target instanceof Element && event.target.closest("dialog[open]"))
      ) {
        lastSpawn = null;
        return;
      }

      if (!box) layout();
      if (!box) return;

      const hostRect = word.getBoundingClientRect();
      const inside =
        event.clientX >= hostRect.left - OUTER_HIT_MARGIN &&
        event.clientX <= hostRect.right + OUTER_HIT_MARGIN &&
        event.clientY >= hostRect.top - OUTER_HIT_MARGIN &&
        event.clientY <= hostRect.bottom + OUTER_HIT_MARGIN;

      if (!inside) {
        lastSpawn = null;
        return;
      }

      const x = event.clientX - hostRect.left;
      const y = event.clientY - hostRect.top;
      headX += (x - headX) * 0.45;
      headY += (y - headY) * 0.45;

      if (!lastSpawn) {
        headX = x;
        headY = y;
        spawnBlob(x, y, 0, 0, 1.05);
        lastSpawn = { x, y };
        ensureLoop();
        return;
      }

      const dx = x - lastSpawn.x;
      const dy = y - lastSpawn.y;
      const dist = Math.hypot(dx, dy);

      // Sub-step interpolation during fast sweeps so the ribbon stays continuous & thick.
      const step = Math.max(7, box.capHeight * 0.14);
      const count = Math.min(18, Math.max(1, Math.ceil(dist / step)));
      for (let i = 1; i <= count; i++) {
        const ratio = i / count;
        spawnBlob(
          lastSpawn.x + dx * ratio,
          lastSpawn.y + dy * ratio,
          dx,
          dy,
          i === count ? 1.02 : 0.96,
        );
      }
      lastSpawn = { x, y };
      ensureLoop();
    };

    const handleLeave = () => {
      lastSpawn = null;
    };

    const reset = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      blobs = [];
      lastSpawn = null;
      clearDisplay();
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      reset();

      if (!preference.matches) return;

      layout();
      void document.fonts.ready.then(() => {
        if (active && preference.matches) layout();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active && preference.matches) layout();
      });
      resizeObserver.observe(word);

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      hero.addEventListener("pointermove", handlePointerMove, opts);
      hero.addEventListener("pointerleave", handleLeave, opts);
      hero.addEventListener("pointercancel", handleLeave, opts);
      window.addEventListener("blur", handleLeave, opts);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) reset();
      }, opts);
    };

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      listeners?.abort();
      resizeObserver?.disconnect();
      preference.removeEventListener("change", setup);
      reset();
    };
  }, []);

  return (
    <span
      ref={wordRef}
      data-title-enter
      style={{
        position: "relative",
        color: "#2B3A8C",
      }}
    >
      Soumen
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          opacity: 0,
          pointerEvents: "none",
          userSelect: "none",
        }}
      />
    </span>
  );
}
