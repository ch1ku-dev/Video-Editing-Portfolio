"use client";

import { useEffect, useRef } from "react";

const CELL = 9;
const DENSITY_CHARS = [".", ":", "=", "+", "*", "%", "#", "@"] as const;
const RIPPLE_CHARS = ["·", ":", "+", ":"] as const;

type Palette = {
  tile: string; // rgba prefix without alpha
  glyph: string; // rgba prefix without alpha
};

const PALETTES: readonly Palette[] = [
  // 0: Deep indigo koi
  { tile: "rgba(43, 58, 140, ", glyph: "rgba(28, 39, 108, " },
  // 1: Muted bronze / taupe-ochre koi (warm contrast)
  { tile: "rgba(140, 115, 91, ", glyph: "rgba(116, 92, 68, " },
  // 2: Periwinkle-slate hammerhead
  { tile: "rgba(91, 107, 192, ", glyph: "rgba(56, 70, 148, " },
  // 3: Soft cool slate koi
  { tile: "rgba(124, 141, 181, ", glyph: "rgba(74, 94, 142, " },
];

interface Creature {
  kind: "koi" | "hammerhead";
  paletteIndex: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  scale: number;
  phase: number;
  swimFreq: number;
  turnOffset: number;
  targetBias: number;
  spineLen: number;
  history: Array<{ x: number; y: number }>;
  wakeTimer: number;
}

interface WakeParticle {
  x: number;
  y: number;
  age: number;
  life: number;
  charIndex: number;
  paletteIndex: number;
}

interface CursorRipple {
  x: number;
  y: number;
  age: number;
  life: number;
  maxRadius: number;
}

function createCreature(
  kind: "koi" | "hammerhead",
  paletteIndex: number,
  x: number,
  y: number,
  angle: number,
  speed: number,
  scale: number,
  phase: number,
  swimFreq: number,
  spineLen: number,
): Creature {
  const history = Array.from({ length: spineLen }, (_, i) => ({
    x: x - Math.cos(angle) * i * 6 * scale,
    y: y - Math.sin(angle) * i * 6 * scale,
  }));
  return {
    kind,
    paletteIndex,
    x,
    y,
    angle,
    speed,
    scale,
    phase,
    swimFreq,
    turnOffset: Math.random() * Math.PI * 2,
    targetBias: 0,
    spineLen,
    history,
    wakeTimer: 0,
  };
}

function normalizeAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function AsciiKoiBackground() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Pre-baked faint micro-dot base matrix for crisp zero-overhead frame blits.
    const dotCanvas = document.createElement("canvas");
    const dotCtx = dotCanvas.getContext("2d");

    let width = 1;
    let height = 1;
    let dpr = 1;
    let cols = 1;
    let rows = 1;
    let rafId = 0;
    let prevTime = 0;
    let simTime = 0;
    let active = true;
    let inView = true;
    let tabVisible = !document.hidden;

    let creatures: Creature[] = [];
    const wakeParticles: WakeParticle[] = [];
    const ripples: CursorRipple[] = [];

    let pointer: { x: number; y: number; active: boolean } = {
      x: -999,
      y: -999,
      active: false,
    };
    let lastRippleSpawn = 0;

    // Reusable cell occupancy map (key = gy * cols + gx).
    const cellDensity = new Map<number, number>();
    const cellPalette = new Map<number, number>();

    const bakeDotGrid = () => {
      dotCanvas.width = Math.max(1, Math.round(width * dpr));
      dotCanvas.height = Math.max(1, Math.round(height * dpr));
      if (!dotCtx) return;

      dotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dotCtx.fillStyle = "#F6F6FC";
      dotCtx.fillRect(0, 0, width, height);

      dotCtx.fillStyle = "rgba(43, 58, 140, 0.085)";
      dotCtx.font = `500 8px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      dotCtx.textAlign = "center";
      dotCtx.textBaseline = "middle";

      for (let gy = 0; gy < rows; gy++) {
        const cy = gy * CELL + CELL / 2;
        for (let gx = 0; gx < cols; gx++) {
          dotCtx.fillText("·", gx * CELL + CELL / 2, cy);
        }
      }
    };

    const seedCreatures = () => {
      const compact = width < 700;
      const baseScale = compact ? 0.88 : Math.min(1.42, Math.max(1.12, width / 1060));

      creatures = [
        // Hero deep indigo koi sweeping across the open upper-center band
        createCreature(
          "koi",
          0,
          width * 0.56,
          height * 0.14,
          0.18,
          42,
          baseScale * 1.15,
          0.2,
          2.5,
          26,
        ),
        // Warm muted bronze / taupe-ochre koi clearly gliding across open lower-center/right
        createCreature(
          "koi",
          1,
          width * 0.62,
          height * 0.85,
          -2.85,
          36,
          baseScale * 1.12,
          2.1,
          2.35,
          25,
        ),
        // Sleek periwinkle-slate hammerhead sweeping diagonally along outer right / lower band
        createCreature(
          "hammerhead",
          2,
          width * 0.9,
          height * 0.42,
          1.78,
          46,
          baseScale * 1.18,
          1.3,
          2.0,
          30,
        ),
        // Smaller cool slate companion koi near lower-left / outer-left
        createCreature(
          "koi",
          3,
          width * 0.09,
          height * 0.56,
          -0.95,
          38,
          baseScale * 0.92,
          4.0,
          2.8,
          22,
        ),
      ];
    };

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      width = Math.ceil(rect.width);
      height = Math.ceil(rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      bakeDotGrid();
      if (creatures.length === 0) {
        seedCreatures();
      }
      renderFrame(0);
    };

    const stampDisc = (
      cx: number,
      cy: number,
      radius: number,
      peakDensity: number,
      paletteIndex: number,
    ) => {
      const minGx = Math.max(0, Math.floor((cx - radius) / CELL));
      const maxGx = Math.min(cols - 1, Math.ceil((cx + radius) / CELL));
      const minGy = Math.max(0, Math.floor((cy - radius) / CELL));
      const maxGy = Math.min(rows - 1, Math.ceil((cy + radius) / CELL));
      const rSq = radius * radius;

      for (let gy = minGy; gy <= maxGy; gy++) {
        const py = gy * CELL + CELL / 2;
        const dy = py - cy;
        for (let gx = minGx; gx <= maxGx; gx++) {
          const px = gx * CELL + CELL / 2;
          const dx = px - cx;
          const dSq = dx * dx + dy * dy;
          if (dSq > rSq) continue;

          const falloff = 1 - Math.sqrt(dSq) / Math.max(radius, 0.1);
          const density = peakDensity * (0.38 + 0.62 * falloff);
          const key = gy * cols + gx;
          if (density > (cellDensity.get(key) ?? 0)) {
            cellDensity.set(key, density);
            cellPalette.set(key, paletteIndex);
          }
        }
      }
    };

    const stampCreature = (c: Creature, t: number) => {
      const n = c.spineLen;
      const isShark = c.kind === "hammerhead";

      // Build undulating spine points from head (0) -> tail (n-1)
      const spine: Array<{ x: number; y: number; nx: number; ny: number; s: number }> = [];
      for (let i = 0; i < n; i++) {
        const frac = i / (n - 1);
        const h = c.history[i];
        const prev = c.history[Math.max(0, i - 1)];
        const next = c.history[Math.min(n - 1, i + 1)];
        let tx = prev.x - next.x;
        let ty = prev.y - next.y;
        const tLen = Math.hypot(tx, ty) || 1;
        tx /= tLen;
        ty /= tLen;
        const nx = -ty;
        const ny = tx;

        // Continuous sinusoidal S-curve undulation growing gracefully toward tail.
        const swayAmp = (isShark ? 14 : 11) * c.scale * Math.pow(frac, 1.35);
        const sway = Math.sin(t * c.swimFreq + c.phase - frac * 4.6) * swayAmp;
        spine.push({
          x: h.x + nx * sway,
          y: h.y + ny * sway,
          nx,
          ny,
          s: frac,
        });
      }

      // 1. Body torso
      for (let i = 0; i < n; i++) {
        const pt = spine[i];
        let bodyR: number;
        let dens: number;

        if (isShark) {
          // Streamlined hammerhead torso tapering smoothly to narrow caudal peduncle.
          bodyR =
            pt.s < 0.28
              ? (12 + pt.s * 24) * c.scale
              : Math.max(2.6, (18.7 * Math.pow(1 - (pt.s - 0.28) / 0.72, 1.18)) * c.scale);
          dens = 0.92 * (1 - pt.s * 0.45);
        } else {
          // Classic plump koi head/shoulder tapering into flowing tail base.
          bodyR =
            pt.s < 0.24
              ? (10 + Math.sin((pt.s / 0.24) * (Math.PI / 2)) * 10) * c.scale
              : Math.max(3.0, (20 * Math.pow(1 - (pt.s - 0.24) / 0.76, 1.12)) * c.scale);
          dens = 0.95 * (1 - pt.s * 0.42);
        }

        stampDisc(pt.x, pt.y, bodyR, dens, c.paletteIndex);
      }

      // 2. Signature Hammerhead cephalofoil (wide T-shaped head!)
      if (isShark && spine.length > 2) {
        const head = spine[1];
        const barHalf = 31 * c.scale;
        const barSteps = 7;
        for (let k = -barSteps; k <= barSteps; k++) {
          const u = k / barSteps;
          const bx = head.x + head.nx * u * barHalf;
          const by = head.y + head.ny * u * barHalf;
          const tipR = (7.2 + (1 - Math.abs(u)) * 3.8) * c.scale;
          stampDisc(bx, by, tipR, 0.88 - Math.abs(u) * 0.14, c.paletteIndex);
        }
      }

      // 3. Flowing pectoral fins
      const pecIdx = isShark ? 7 : 6;
      if (spine[pecIdx]) {
        const p = spine[pecIdx];
        const finLen = (isShark ? 40 : 31) * c.scale;
        const finFlap = Math.sin(t * c.swimFreq * 0.85 + c.phase) * 0.16;
        const finSteps = 6;

        for (const side of [-1, 1]) {
          for (let f = 1; f <= finSteps; f++) {
            const u = f / finSteps;
            const sweepBack = u * (isShark ? 22 : 16) * c.scale;
            const tx = spine[Math.max(0, pecIdx - 1)].x - spine[Math.min(n - 1, pecIdx + 1)].x;
            const ty = spine[Math.max(0, pecIdx - 1)].y - spine[Math.min(n - 1, pecIdx + 1)].y;
            const tLen = Math.hypot(tx, ty) || 1;
            const fx =
              p.x +
              p.nx * side * u * finLen * (1 + finFlap * side) -
              (tx / tLen) * sweepBack;
            const fy =
              p.y +
              p.ny * side * u * finLen * (1 + finFlap * side) -
              (ty / tLen) * sweepBack;
            const fr = (isShark ? 8.5 : 9.2) * (1 - u * 0.62) * c.scale;
            stampDisc(fx, fy, fr, 0.56 * (1 - u * 0.38), c.paletteIndex);
          }
        }
      }

      // 4. Secondary pelvic fins (for koi) or dorsal hint (for shark)
      const rearIdx = isShark ? 16 : 14;
      if (!isShark && spine[rearIdx]) {
        const rp = spine[rearIdx];
        for (const side of [-1, 1]) {
          for (let f = 1; f <= 3; f++) {
            const u = f / 3;
            const fx = rp.x + rp.nx * side * u * 16 * c.scale;
            const fy = rp.y + rp.ny * side * u * 16 * c.scale;
            stampDisc(fx, fy, 6.2 * (1 - u * 0.45) * c.scale, 0.42 * (1 - u * 0.3), c.paletteIndex);
          }
        }
      }

      // 5. Forked crescent / flowing fan tail
      const tail = spine[n - 1];
      const beforeTail = spine[n - 3];
      let btx = tail.x - beforeTail.x;
      let bty = tail.y - beforeTail.y;
      const btLen = Math.hypot(btx, bty) || 1;
      btx /= btLen;
      bty /= btLen;
      const bnx = -bty;
      const bny = btx;
      const forkSpan = (isShark ? 30 : 22) * c.scale;
      const forkLength = (isShark ? 28 : 26) * c.scale;

      for (const side of [-1, 1]) {
        for (let k = 1; k <= 5; k++) {
          const u = k / 5;
          const kx = tail.x + btx * u * forkLength + bnx * side * u * forkSpan;
          const ky = tail.y + bty * u * forkLength + bny * side * u * forkSpan;
          const kr = (isShark ? 6.5 : 8.8) * (1 - u * 0.52) * c.scale;
          stampDisc(kx, ky, kr, 0.48 * (1 - u * 0.32), c.paletteIndex);
        }
      }

      return tail;
    };

    const renderFrame = (dt: number) => {
      // Advance physics only when dt > 0
      if (dt > 0) {
        simTime += dt;

        // Update creatures along organic curved pond paths + gentle cursor steering
        const pad = 160;
        for (let i = 0; i < creatures.length; i++) {
          const c = creatures[i];

          // Gentle organic wandering curvature
          const wander =
            Math.sin(simTime * 0.28 + c.turnOffset) * 0.26 +
            Math.sin(simTime * 0.13 + c.turnOffset * 2.1) * 0.14;
          c.angle += wander * dt;

          // Subtle cursor avoidance / steering when pointer glides near
          if (pointer.active) {
            const dx = c.x - pointer.x;
            const dy = c.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 190 && dist > 1) {
              const awayAngle = Math.atan2(dy, dx);
              const diff = normalizeAngle(awayAngle - c.angle);
              const steerStrength = (1 - dist / 190) * 1.15;
              c.angle += diff * steerStrength * dt;
            }
          }

          c.x += Math.cos(c.angle) * c.speed * dt;
          c.y += Math.sin(c.angle) * c.speed * dt;

          // Wrap smoothly around padded viewport edges (re-seeding tail trail cleanly)
          let wrapped = false;
          if (c.x < -pad) {
            c.x = width + pad;
            wrapped = true;
          } else if (c.x > width + pad) {
            c.x = -pad;
            wrapped = true;
          }
          if (c.y < -pad) {
            c.y = height + pad;
            wrapped = true;
          } else if (c.y > height + pad) {
            c.y = -pad;
            wrapped = true;
          }

          if (wrapped) {
            for (let k = 0; k < c.history.length; k++) {
              c.history[k].x = c.x - Math.cos(c.angle) * k * 6 * c.scale;
              c.history[k].y = c.y - Math.sin(c.angle) * k * 6 * c.scale;
            }
          } else {
            // Follow-the-leader spine segment constraints for fluid bending
            c.history[0].x = c.x;
            c.history[0].y = c.y;
            const segDist = 6.2 * c.scale;
            for (let k = 1; k < c.history.length; k++) {
              const prev = c.history[k - 1];
              const curr = c.history[k];
              const dx = curr.x - prev.x;
              const dy = curr.y - prev.y;
              const d = Math.hypot(dx, dy) || 0.001;
              if (d > segDist) {
                curr.x = prev.x + (dx / d) * segDist;
                curr.y = prev.y + (dy / d) * segDist;
              }
            }
          }

          // Emit trailing ASCII wake particles behind moving tail
          c.wakeTimer += dt;
          if (c.wakeTimer > 0.14) {
            c.wakeTimer = 0;
            const tEnd = c.history[c.history.length - 1];
            wakeParticles.push({
              x: tEnd.x + (Math.random() - 0.5) * 14,
              y: tEnd.y + (Math.random() - 0.5) * 14,
              age: 0,
              life: 1.2 + Math.random() * 0.6,
              charIndex: Math.floor(Math.random() * RIPPLE_CHARS.length),
              paletteIndex: c.paletteIndex,
            });
            if (wakeParticles.length > 90) wakeParticles.shift();
          }
        }

        // Age wake particles
        let wWrite = 0;
        for (let i = 0; i < wakeParticles.length; i++) {
          const wp = wakeParticles[i];
          wp.age += dt;
          if (wp.age < wp.life) wakeParticles[wWrite++] = wp;
        }
        wakeParticles.length = wWrite;

        // Age cursor ripples
        let rWrite = 0;
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          rp.age += dt;
          if (rp.age < rp.life) ripples[rWrite++] = rp;
        }
        ripples.length = rWrite;
      }

      // Clear and blit quiet micro-dot grid
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(dotCanvas, 0, 0, width, height);

      // Rasterize creatures into shared grid maps
      cellDensity.clear();
      cellPalette.clear();
      for (let i = 0; i < creatures.length; i++) {
        stampCreature(creatures[i], simTime);
      }

      ctx.font = `600 8.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // 1. Draw trailing water-ripple ASCII wake particles
      for (let i = 0; i < wakeParticles.length; i++) {
        const wp = wakeParticles[i];
        const fade = 1 - wp.age / wp.life;
        const gx = Math.floor(wp.x / CELL);
        const gy = Math.floor(wp.y / CELL);
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
        const pal = PALETTES[wp.paletteIndex];
        ctx.fillStyle = `${pal.glyph}${(fade * 0.42).toFixed(3)})`;
        ctx.fillText(RIPPLE_CHARS[wp.charIndex], gx * CELL + CELL / 2, gy * CELL + CELL / 2);
      }

      // 2. Draw delicate cursor ring ripples on the matrix grid
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const t = rp.age / rp.life;
        const radius = rp.maxRadius * t;
        const fade = (1 - t) * 0.46;
        const steps = Math.max(14, Math.round((radius * Math.PI * 2) / 11));
        ctx.fillStyle = `rgba(79, 70, 229, ${fade.toFixed(3)})`;
        for (let k = 0; k < steps; k++) {
          const ang = (k / steps) * Math.PI * 2;
          const gx = Math.floor((rp.x + Math.cos(ang) * radius) / CELL);
          const gy = Math.floor((rp.y + Math.sin(ang) * radius) / CELL);
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
          ctx.fillText(k % 3 === 0 ? "+" : ":", gx * CELL + CELL / 2, gy * CELL + CELL / 2);
        }
      }

      // 3. Draw active ASCII-mosaic silhouette cells (tinted square tile + density glyph)
      cellDensity.forEach((density, key) => {
        const gx = key % cols;
        const gy = Math.floor(key / cols);
        const px = gx * CELL;
        const py = gy * CELL;
        const pal = PALETTES[cellPalette.get(key) ?? 0];

        const tileAlpha = Math.min(0.4, 0.12 + density * 0.28);
        const glyphAlpha = Math.min(0.92, 0.34 + density * 0.56);
        const charIdx = Math.min(
          DENSITY_CHARS.length - 1,
          Math.max(0, Math.floor(density * DENSITY_CHARS.length)),
        );

        ctx.fillStyle = `${pal.tile}${tileAlpha.toFixed(3)})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        ctx.fillStyle = `${pal.glyph}${glyphAlpha.toFixed(3)})`;
        ctx.fillText(DENSITY_CHARS[charIdx], px + CELL / 2, py + CELL / 2 + 0.3);
      });
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active || !inView || !tabVisible || reducedMotion.matches) {
        prevTime = 0;
        return;
      }

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureRunning = () => {
      if (!rafId && active && inView && tabVisible && !reducedMotion.matches) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reducedMotion.matches) return;
      const rect = wrapper.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) {
        pointer.active = false;
        return;
      }

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointer = { x, y, active: true };

      const now = performance.now();
      if (now - lastRippleSpawn > 160) {
        lastRippleSpawn = now;
        ripples.push({
          x,
          y,
          age: 0,
          life: 0.95,
          maxRadius: 68,
        });
        if (ripples.length > 6) ripples.shift();
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      if (tabVisible) ensureRunning();
      else stopLoop();
    };

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        stopLoop();
        renderFrame(0);
      } else {
        ensureRunning();
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView) ensureRunning();
        else stopLoop();
      },
      { threshold: 0.02 },
    );

    const ro = new ResizeObserver(() => {
      if (active) resize();
    });

    resize();
    io.observe(wrapper);
    ro.observe(wrapper);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    reducedMotion.addEventListener("change", onMotionChange);

    if (!reducedMotion.matches) {
      ensureRunning();
    }

    return () => {
      active = false;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="ascii-koi-bg" aria-hidden="true">
      <canvas ref={canvasRef} className="ascii-koi-canvas" />
    </div>
  );
}
