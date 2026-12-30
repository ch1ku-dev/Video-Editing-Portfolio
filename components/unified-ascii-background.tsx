"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const CELL = 10;
const RIPPLE_LIFE = 0.28; // ~280ms smooth decay back to quiet matrix dots.
const WATERMARK_KOI_ALPHA = 0.42; // Subtle contrast on Home / Work / Info.
const DENSITY_CHARS = [".", ":", "=", "+", "*", "%", "#", "@"] as const;
const RIPPLE_CHARS = ["·", ":", "+", ":"] as const;
const POINTER_QUERY = "(hover: hover) and (pointer: fine)";
const COARSE_POINTER_QUERY = "(hover: none), (pointer: coarse)";
const MOBILE_FRAME_MS = 32; // ~30fps ambient pacing on mobile to save GPU/battery

type Palette = {
  tile: string;
  glyph: string;
};

const LIGHT_PALETTES: readonly Palette[] = [
  // 0: Deep indigo koi
  { tile: "rgba(43, 58, 140, ", glyph: "rgba(28, 39, 108, " },
  // 1: Muted bronze / taupe-ochre koi (warm contrast)
  { tile: "rgba(140, 115, 91, ", glyph: "rgba(116, 92, 68, " },
  // 2: Periwinkle-slate hammerhead
  { tile: "rgba(91, 107, 192, ", glyph: "rgba(56, 70, 148, " },
  // 3: Soft cool slate koi
  { tile: "rgba(124, 141, 181, ", glyph: "rgba(74, 94, 142, " },
];

const DARK_PALETTES: readonly Palette[] = [
  // 0: Warm muted bronze-gold koi
  { tile: "rgba(200, 151, 101, ", glyph: "rgba(200, 151, 101, " },
  // 1: Champagne-amber koi
  { tile: "rgba(200, 151, 101, ", glyph: "rgba(229, 195, 141, " },
  // 2: Muted gold hammerhead
  { tile: "rgba(200, 151, 101, ", glyph: "rgba(229, 195, 141, " },
  // 3: Soft warm bronze koi
  { tile: "rgba(200, 151, 101, ", glyph: "rgba(200, 151, 101, " },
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

export function UnifiedAsciiBackground() {
  const pathname = usePathname();
  const isHireRoute = pathname === "/hire" || pathname.startsWith("/hire/");
  const isHireRef = useRef(isHireRoute);
  const kickRef = useRef<(() => void) | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const attractTargetsRef = useRef<
    Array<{ x: number; y: number; createdAt: number }>
  >([]);

  useEffect(() => {
    isHireRef.current = isHireRoute;
    kickRef.current?.();
  }, [isHireRoute]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia(POINTER_QUERY);
    const coarsePointer = window.matchMedia(COARSE_POINTER_QUERY);

    // Offscreen pre-baked dot matrix (#F6F6FC + faint 10x10 · dots).
    const dotCanvas = document.createElement("canvas");
    const dotCtx = dotCanvas.getContext("2d");

    // Offscreen creature layer so bottom ~80px vertical edge fade applies cleanly
    // without erasing the base matrix dots.
    const creatureCanvas = document.createElement("canvas");
    const creatureCtx = creatureCanvas.getContext("2d");

    let width = 1;
    let height = 1;
    let dpr = 1;
    let cols = 1;
    let rows = 1;

    let rafId = 0;
    let prevTime = 0;
    let simTime = 0;
    let active = true;
    let tabVisible = !document.hidden;

    // Smooth opacity multiplier: 1.0 on /hire, 0.42 subtle watermark elsewhere.
    let isDark = readDomTheme() === "dark";
    const isCalmStatic = () => reducedMotion.matches;
    const getTargetKoiAlpha = () =>
      isCalmStatic()
        ? 0
        : isHireRef.current
          ? 1
          : isDark
            ? 0.85
            : WATERMARK_KOI_ALPHA;
    let koiAlpha = getTargetKoiAlpha();

    let creatures: Creature[] = [];
    const wakeParticles: WakeParticle[] = [];
    const activeRipples = new Map<number, number>(); // cellKey -> age (seconds)
    const ATTRACT_LIFETIME_MS = 3200;
    const ATTRACT_ORBIT_RADIUS = 45;
    const getMaxAttractRadius = () => Math.min(320, width * 0.65);
    const MAX_ATTRACT_TARGETS = 3;
    const attractTargets = attractTargetsRef.current;
    attractTargets.length = 0;

    const cellDensity = new Map<number, number>();
    const cellPalette = new Map<number, number>();

    let pointer = { x: -999, y: -999, active: false };
    let lastRipplePos: { x: number; y: number } | null = null;

    const bakeDotGrid = () => {
      dotCanvas.width = Math.max(1, Math.round(width * dpr));
      dotCanvas.height = Math.max(1, Math.round(height * dpr));
      if (!dotCtx) return;

      dotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dotCtx.fillStyle = isDark ? "#0E0D0C" : "#F6F6FC";
      dotCtx.fillRect(0, 0, width, height);

      dotCtx.fillStyle = isDark
        ? "rgba(229, 227, 219, 0.045)"
        : "rgba(43, 58, 140, 0.085)";
      dotCtx.font =
        "500 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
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
      const compact = width < 768;
      if (compact) {
        const mobileScale = Math.min(0.92, Math.max(0.76, width / 460));
        creatures = [
          createCreature(
            "koi",
            0,
            width * 0.72,
            height * 0.2,
            2.35,
            34,
            mobileScale * 1.05,
            0.2,
            2.45,
            20,
          ),
          createCreature(
            "koi",
            1,
            width * 0.22,
            height * 0.56,
            -0.65,
            32,
            mobileScale * 0.98,
            2.2,
            2.35,
            19,
          ),
          createCreature(
            "hammerhead",
            2,
            width * 0.78,
            height * 0.78,
            -2.4,
            36,
            mobileScale * 1.0,
            1.3,
            2.05,
            22,
          ),
        ];
        return;
      }

      const baseScale = Math.min(1.4, Math.max(1.1, width / 1080));

      creatures = [
        createCreature(
          "koi",
          0,
          width * 0.56,
          height * 0.16,
          0.16,
          42,
          baseScale * 1.15,
          0.2,
          2.5,
          26,
        ),
        createCreature(
          "koi",
          1,
          width * 0.62,
          height * 0.8,
          -2.85,
          36,
          baseScale * 1.12,
          2.1,
          2.35,
          25,
        ),
        createCreature(
          "hammerhead",
          2,
          width * 0.88,
          height * 0.44,
          1.82,
          46,
          baseScale * 1.18,
          1.3,
          2.0,
          30,
        ),
        createCreature(
          "koi",
          3,
          width * 0.1,
          height * 0.6,
          -0.92,
          38,
          baseScale * 0.92,
          4.0,
          2.8,
          22,
        ),
      ];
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

      const spine: Array<{
        x: number;
        y: number;
        nx: number;
        ny: number;
        s: number;
      }> = [];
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

      // 1. Torso
      for (let i = 0; i < n; i++) {
        const pt = spine[i];
        let bodyR: number;
        let dens: number;
        if (isShark) {
          bodyR =
            pt.s < 0.28
              ? (12 + pt.s * 24) * c.scale
              : Math.max(
                  2.6,
                  18.7 * Math.pow(1 - (pt.s - 0.28) / 0.72, 1.18) * c.scale,
                );
          dens = 0.92 * (1 - pt.s * 0.45);
        } else {
          bodyR =
            pt.s < 0.24
              ? (10 + Math.sin((pt.s / 0.24) * (Math.PI / 2)) * 10) * c.scale
              : Math.max(
                  3.0,
                  20 * Math.pow(1 - (pt.s - 0.24) / 0.76, 1.12) * c.scale,
                );
          dens = 0.95 * (1 - pt.s * 0.42);
        }
        stampDisc(pt.x, pt.y, bodyR, dens, c.paletteIndex);
      }

      // 2. Signature Hammerhead cephalofoil (wide T-shaped head)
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
        const tx =
          spine[Math.max(0, pecIdx - 1)].x -
          spine[Math.min(n - 1, pecIdx + 1)].x;
        const ty =
          spine[Math.max(0, pecIdx - 1)].y -
          spine[Math.min(n - 1, pecIdx + 1)].y;
        const tLen = Math.hypot(tx, ty) || 1;

        for (const side of [-1, 1]) {
          for (let f = 1; f <= finSteps; f++) {
            const u = f / finSteps;
            const sweepBack = u * (isShark ? 22 : 16) * c.scale;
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

      // 4. Secondary pelvic fins for koi
      if (!isShark && spine[14]) {
        const rp = spine[14];
        for (const side of [-1, 1]) {
          for (let f = 1; f <= 3; f++) {
            const u = f / 3;
            const fx = rp.x + rp.nx * side * u * 16 * c.scale;
            const fy = rp.y + rp.ny * side * u * 16 * c.scale;
            stampDisc(
              fx,
              fy,
              6.2 * (1 - u * 0.45) * c.scale,
              0.42 * (1 - u * 0.3),
              c.paletteIndex,
            );
          }
        }
      }

      // 5. Forked crescent / fan tail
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
    };

    const drawScene = (dt: number) => {
      const targetKoi = getTargetKoiAlpha();

      if (dt > 0) {
        const isCompact = coarsePointer.matches || width < 768;
        const fadeStep = 1 - Math.exp(-4.8 * dt);
        koiAlpha += (targetKoi - koiAlpha) * fadeStep;
        if (Math.abs(targetKoi - koiAlpha) < 0.004) koiAlpha = targetKoi;

        // Age cursor-proximity ASCII ripples (~280ms decay back to ·)
        activeRipples.forEach((age, key) => {
          const next = age + dt;
          if (next >= RIPPLE_LIFE) activeRipples.delete(key);
          else activeRipples.set(key, next);
        });

        // Update marine creatures only when visible or fading
        if (koiAlpha > 0.004) {
          simTime += dt;
          const nowMs = performance.now();
          while (
            attractTargets.length > 0 &&
            nowMs - attractTargets[0].createdAt >= ATTRACT_LIFETIME_MS
          ) {
            attractTargets.shift();
          }

          const pad = 160;
          const maxAttractRadius = getMaxAttractRadius();
          for (let i = 0; i < creatures.length; i++) {
            const c = creatures[i];

            // Pick the nearest active ripple within maxAttractRadius (CSS viewport px = creature coords).
            let nearestTarget: { x: number; y: number; createdAt: number } | null = null;
            let nearestDist = Infinity;
            let nearestDx = 0;
            let nearestDy = 0;
            for (let tIdx = 0; tIdx < attractTargets.length; tIdx++) {
              const candidate = attractTargets[tIdx];
              const rx = candidate.x - c.x;
              const ry = candidate.y - c.y;
              const rDist = Math.hypot(rx, ry);
              if (rDist <= maxAttractRadius && rDist < nearestDist) {
                nearestTarget = candidate;
                nearestDist = rDist;
                nearestDx = rx;
                nearestDy = ry;
              }
            }

            let proximity = 0;
            let timeFade = 0;
            if (nearestTarget) {
              const age = Math.max(0, nowMs - nearestTarget.createdAt);
              const ageRatio = Math.min(1, age / ATTRACT_LIFETIME_MS);
              // Hold attraction strong while fish curves in, then release smoothly near 3.2s.
              timeFade = Math.max(0, 1 - Math.pow(ageRatio, 2.2));
              proximity = Math.max(0, 1 - nearestDist / maxAttractRadius);
            }

            // 1. Ambient wander first so ripple attraction overrides it cleanly without fighting.
            const wander =
              Math.sin(simTime * 0.28 + c.turnOffset) * 0.26 +
              Math.sin(simTime * 0.13 + c.turnOffset * 2.1) * 0.14;
            const wanderScale = nearestTarget ? Math.max(0.15, 1 - timeFade * 0.85) : 1;
            c.angle += wander * dt * wanderScale;

            // 2. Local ripple attraction steering (only for fishes within ~320px).
            let speedMult = 1;
            if (nearestTarget && timeFade > 0.01 && nearestDist > 0.5) {
              const toAngle = Math.atan2(nearestDy, nearestDx);
              // Smoothly blend radial pull into gentle tangential orbit within ~45px to prevent jitter.
              const orbitDir = i % 2 === 0 ? 1 : -1;
              const tangentAngle = toAngle + (Math.PI / 2) * orbitDir;
              const orbitBlend = Math.max(
                0,
                Math.min(
                  1,
                  1 - (nearestDist - ATTRACT_ORBIT_RADIUS * 0.4) / ATTRACT_ORBIT_RADIUS,
                ),
              );
              const desiredAngle =
                toAngle + normalizeAngle(tangentAngle - toAngle) * orbitBlend;
              const diff = normalizeAngle(desiredAngle - c.angle);
              const turnRate = 3.8 * (0.35 + 0.65 * proximity) * timeFade;
              const maxTurn = (1.3 + 2.7 * proximity) * timeFade * dt;
              const turnStep = Math.max(
                -maxTurn,
                Math.min(maxTurn, diff * turnRate * dt),
              );
              c.angle = normalizeAngle(c.angle + turnStep);

              const approachFactor = Math.min(1, nearestDist / 120);
              speedMult =
                1 +
                0.32 *
                  timeFade *
                  (0.25 + 0.75 * approachFactor) *
                  (0.35 + 0.65 * proximity);
            }

            // 3. Only apply cursor avoidance to fishes not actively drawn to a click ripple.
            if (pointer.active && !nearestTarget) {
              const dx = c.x - pointer.x;
              const dy = c.y - pointer.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 190 && dist > 1) {
                const awayAngle = Math.atan2(dy, dx);
                const diff = normalizeAngle(awayAngle - c.angle);
                c.angle += diff * (1 - dist / 190) * 1.15 * dt;
              }
            }

            c.x += Math.cos(c.angle) * c.speed * speedMult * dt;
            c.y += Math.sin(c.angle) * c.speed * speedMult * dt;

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

            c.wakeTimer += dt;
            const wakeInterval = isCompact ? 0.22 : 0.14;
            const maxWakeParticles = isCompact ? 42 : 90;
            if (c.wakeTimer > wakeInterval) {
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
              if (wakeParticles.length > maxWakeParticles) wakeParticles.shift();
            }
          }

          let wWrite = 0;
          for (let i = 0; i < wakeParticles.length; i++) {
            const wp = wakeParticles[i];
            wp.age += dt;
            if (wp.age < wp.life) wakeParticles[wWrite++] = wp;
          }
          wakeParticles.length = wWrite;
        }
      }

      // Layer 1: Unified soft porcelain base + quiet 10x10 micro-dot matrix
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(dotCanvas, 0, 0, width, height);

      // Layer 2: Subtle cursor-proximity ASCII ripples (:, +, ·) on all routes
      if (activeRipples.size > 0) {
        ctx.font =
          "600 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        activeRipples.forEach((age, key) => {
          const t = age / RIPPLE_LIFE;
          const fade = Math.max(0, 1 - t);
          const gx = key % cols;
          const gy = Math.floor(key / cols);
          const char =
            t < 0.32 ? "+" : t < 0.68 ? ":" : "·";
          ctx.fillStyle = isDark
            ? `rgba(229, 195, 141, ${(0.22 * fade).toFixed(3)})`
            : `rgba(79, 70, 229, ${(0.22 * fade).toFixed(3)})`;
          ctx.fillText(char, gx * CELL + CELL / 2, gy * CELL + CELL / 2);
        });
      }

      // Layer 3: Route-aware ASCII koi & hammerhead silhouettes across all routes
      // (full 1.0 opacity on /hire, subtle 0.42 watermark elsewhere) with soft ~80px bottom fade.
      if (koiAlpha > 0.004 && creatureCtx) {
        creatureCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        creatureCtx.clearRect(0, 0, width, height);

        cellDensity.clear();
        cellPalette.clear();
        for (let i = 0; i < creatures.length; i++) {
          stampCreature(creatures[i], simTime);
        }

        creatureCtx.font =
          "600 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
        creatureCtx.textAlign = "center";
        creatureCtx.textBaseline = "middle";

        const palettes = isDark ? DARK_PALETTES : LIGHT_PALETTES;

        // Wake trail particles
        for (let i = 0; i < wakeParticles.length; i++) {
          const wp = wakeParticles[i];
          const fade = 1 - wp.age / wp.life;
          const gx = Math.floor(wp.x / CELL);
          const gy = Math.floor(wp.y / CELL);
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
          const pal = palettes[wp.paletteIndex];
          const wakeScale = isDark ? 0.14 : 0.42;
          creatureCtx.fillStyle = `${pal.glyph}${(fade * wakeScale).toFixed(3)})`;
          creatureCtx.fillText(
            RIPPLE_CHARS[wp.charIndex],
            gx * CELL + CELL / 2,
            gy * CELL + CELL / 2,
          );
        }

        // Creature ASCII mosaic tiles + density glyphs
        cellDensity.forEach((density, key) => {
          const gx = key % cols;
          const gy = Math.floor(key / cols);
          const px = gx * CELL;
          const py = gy * CELL;
          const pal = palettes[cellPalette.get(key) ?? 0];

          const tileAlpha = isDark
            ? Math.min(0.032, density * 0.032)
            : Math.min(0.4, 0.12 + density * 0.28);
          const glyphAlpha = isDark
            ? Math.min(0.24, 0.15 + density * 0.09)
            : Math.min(0.92, 0.34 + density * 0.56);
          const charIdx = Math.min(
            DENSITY_CHARS.length - 1,
            Math.max(0, Math.floor(density * DENSITY_CHARS.length)),
          );

          creatureCtx.fillStyle = `${pal.tile}${tileAlpha.toFixed(3)})`;
          creatureCtx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

          creatureCtx.fillStyle = `${pal.glyph}${glyphAlpha.toFixed(3)})`;
          creatureCtx.fillText(
            DENSITY_CHARS[charIdx],
            px + CELL / 2,
            py + CELL / 2 + 0.3,
          );
        });

        // Soft vertical dissolve over the bottom ~80px of the viewport
        const fadeHeight = Math.min(80, height * 0.18);
        const maskGrad = creatureCtx.createLinearGradient(
          0,
          height - fadeHeight,
          0,
          height,
        );
        maskGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        maskGrad.addColorStop(1, "rgba(0, 0, 0, 1)");
        creatureCtx.globalCompositeOperation = "destination-out";
        creatureCtx.fillStyle = maskGrad;
        creatureCtx.fillRect(0, height - fadeHeight, width, fadeHeight);
        creatureCtx.globalCompositeOperation = "source-over";

        ctx.globalAlpha = koiAlpha;
        ctx.drawImage(creatureCanvas, 0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active || !tabVisible || isCalmStatic()) {
        prevTime = 0;
        return;
      }

      if (prevTime && (coarsePointer.matches || width < 768)) {
        if (now - prevTime < MOBILE_FRAME_MS) {
          rafId = window.requestAnimationFrame(tick);
          return;
        }
      }

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;
      drawScene(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (!rafId && active && tabVisible && !isCalmStatic()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    kickRef.current = () => {
      if (isCalmStatic()) {
        koiAlpha = 0;
        drawScene(0);
        return;
      }
      ensureLoop();
    };

    const resize = () => {
      const nextWidth = Math.max(1, window.innerWidth);
      const nextHeight = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        creatures.length > 0 &&
        nextWidth === width &&
        nextHeight === height &&
        nextDpr === dpr
      ) {
        return;
      }
      width = nextWidth;
      height = nextHeight;
      dpr = nextDpr;
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      creatureCanvas.width = canvas.width;
      creatureCanvas.height = canvas.height;

      bakeDotGrid();
      if (creatures.length === 0) seedCreatures();
      drawScene(0);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
    };

    const spawnRippleAt = (x: number, y: number) => {
      const r = 34;
      const minGx = Math.max(0, Math.floor((x - r) / CELL));
      const maxGx = Math.min(cols - 1, Math.ceil((x + r) / CELL));
      const minGy = Math.max(0, Math.floor((y - r) / CELL));
      const maxGy = Math.min(rows - 1, Math.ceil((y + r) / CELL));

      for (let gy = minGy; gy <= maxGy; gy++) {
        for (let gx = minGx; gx <= maxGx; gx++) {
          const px = gx * CELL + CELL / 2;
          const py = gy * CELL + CELL / 2;
          const dist = Math.hypot(px - x, py - y);
          if (dist > r || dist < r * 0.48) continue;
          const key = gy * cols + gx;
          activeRipples.set(key, 0);
        }
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        reducedMotion.matches ||
        !finePointer.matches
      ) {
        return;
      }
      const x = event.clientX;
      const y = event.clientY;
      pointer = { x, y, active: true };

      if (
        !lastRipplePos ||
        Math.hypot(x - lastRipplePos.x, y - lastRipplePos.y) > 18
      ) {
        spawnRippleAt(x, y);
        lastRipplePos = { x, y };
        ensureLoop();
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
      lastRipplePos = null;
    };

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      if (tabVisible && !isCalmStatic()) {
        ensureLoop();
      } else if (!tabVisible) {
        stopLoop();
      }
    };

    const onMotionChange = () => {
      if (isCalmStatic()) {
        stopLoop();
        activeRipples.clear();
        koiAlpha = 0;
        drawScene(0);
      } else {
        ensureLoop();
      }
    };

    const unsubscribeTheme = subscribeToTheme((nextTheme) => {
      isDark = nextTheme === "dark";
      koiAlpha = getTargetKoiAlpha();
      bakeDotGrid();
      drawScene(0);
      if (!isCalmStatic()) ensureLoop();
    });

    const onRippleAttract = (event: Event) => {
      if (reducedMotion.matches) return;
      const custom = event as CustomEvent<{
        x?: number;
        y?: number;
        createdAt?: number;
      }>;
      const detail = custom.detail;
      if (
        !detail ||
        typeof detail.x !== "number" ||
        typeof detail.y !== "number"
      ) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      attractTargets.push({
        x: detail.x - rect.left,
        y: detail.y - rect.top,
        createdAt:
          typeof detail.createdAt === "number"
            ? detail.createdAt
            : performance.now(),
      });
      if (attractTargets.length > MAX_ATTRACT_TARGETS) {
        attractTargets.shift();
      }
      if (!isCalmStatic()) ensureLoop();
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("koi:ripple-attract", onRippleAttract);
    document.addEventListener("mouseleave", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    reducedMotion.addEventListener("change", onMotionChange);
    finePointer.addEventListener("change", onMotionChange);

    if (!isCalmStatic()) {
      ensureLoop();
    }

    return () => {
      active = false;
      kickRef.current = null;
      unsubscribeTheme();
      stopLoop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("koi:ripple-attract", onRippleAttract);
      document.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      reducedMotion.removeEventListener("change", onMotionChange);
      finePointer.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="unified-ascii-canvas"
      aria-hidden="true"
    />
  );
}
