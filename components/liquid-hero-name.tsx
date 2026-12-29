"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";

const HOVER_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const NODE_COUNT = 22;
const OUTER_HIT_MARGIN = 14;
const MIN_RADIUS = 22;
const MAX_RADIUS = 34;

interface LiquidNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  peakR: number;
  age: number;
  life: number;
}

const INDICES = Array.from({ length: NODE_COUNT }, (_, i) => i);

export function LiquidHeroName() {
  const wordRef = useRef<HTMLSpanElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const filterRef = useRef<SVGFilterElement>(null);
  const maskRef = useRef<SVGMaskElement>(null);
  const gradRef = useRef<SVGLinearGradientElement>(null);
  const clipTextRef = useRef<SVGTextElement>(null);
  const rectRef = useRef<SVGRectElement>(null);
  const circleRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    const word = wordRef.current;
    const svg = svgRef.current;
    const filter = filterRef.current;
    const mask = maskRef.current;
    const grad = gradRef.current;
    const clipText = clipTextRef.current;
    const fillRect = rectRef.current;
    if (!word || !svg || !filter || !mask || !grad || !clipText || !fillRect) return;

    const textNode = word.firstChild;
    const hero = word.closest<HTMLElement>(".studio-hero");
    if (!(textNode instanceof Text) || !hero) return;

    const preference = window.matchMedia(HOVER_QUERY);

    const nodes: LiquidNode[] = Array.from({ length: NODE_COUNT }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 0,
      peakR: 0,
      age: 1,
      life: 0.46,
    }));

    let nextSlot = 0;
    let rafId = 0;
    let prevTime = 0;
    let lastPos: { x: number; y: number } | null = null;
    let lastTime = 0;
    let active = true;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let hostW = 1;
    let hostH = 1;

    const measureAndAlign = () => {
      const hostRect = word.getBoundingClientRect();
      if (hostRect.width <= 0 || hostRect.height <= 0) return;
      hostW = Math.ceil(hostRect.width);
      hostH = Math.ceil(hostRect.height);

      const styles = getComputedStyle(word);
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const textRect = range.getBoundingClientRect();

      // Measure exact CSS alphabetic baseline via zero-width inline probe.
      const probe = document.createElement("span");
      probe.style.cssText =
        "display:inline-block;width:0;height:0;padding:0;margin:0;border:0;vertical-align:baseline;";
      word.insertBefore(probe, textNode.nextSibling);
      const probeRect = probe.getBoundingClientRect();
      probe.remove();

      const baselineY = probeRect.bottom - hostRect.top;
      const textX = textRect.left - hostRect.left;

      svg.setAttribute("viewBox", `0 0 ${hostW} ${hostH}`);
      svg.style.width = `${hostW}px`;
      svg.style.height = `${hostH}px`;

      const pad = 48;
      filter.setAttribute("x", String(-pad));
      filter.setAttribute("y", String(-pad));
      filter.setAttribute("width", String(hostW + pad * 2));
      filter.setAttribute("height", String(hostH + pad * 2));

      mask.setAttribute("x", String(-pad));
      mask.setAttribute("y", String(-pad));
      mask.setAttribute("width", String(hostW + pad * 2));
      mask.setAttribute("height", String(hostH + pad * 2));

      fillRect.setAttribute("width", String(hostW));
      fillRect.setAttribute("height", String(hostH));

      clipText.setAttribute("x", textX.toFixed(2));
      clipText.setAttribute("y", baselineY.toFixed(2));
      clipText.style.fontFamily = styles.fontFamily;
      clipText.style.fontSize = styles.fontSize;
      clipText.style.fontWeight = styles.fontWeight;
      clipText.style.fontStyle = styles.fontStyle;
      clipText.style.letterSpacing = styles.letterSpacing;
    };

    const syncCircle = (index: number, node: LiquidNode) => {
      const el = circleRefs.current[index];
      if (!el) return;
      if (node.r <= 0.1) {
        if (el.getAttribute("r") !== "0") el.setAttribute("r", "0");
        return;
      }
      el.setAttribute("cx", node.x.toFixed(1));
      el.setAttribute("cy", node.y.toFixed(1));
      el.setAttribute("r", node.r.toFixed(1));
    };

    const resetNodes = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      lastPos = null;
      lastTime = 0;
      for (let i = 0; i < NODE_COUNT; i++) {
        nodes[i].r = 0;
        nodes[i].peakR = 0;
        nodes[i].age = nodes[i].life;
        syncCircle(i, nodes[i]);
      }
      fillRect.style.opacity = "0";
    };

    const spawnNode = (x: number, y: number, vx: number, vy: number, speed: number) => {
      const radius = Math.min(
        MAX_RADIUS,
        Math.max(MIN_RADIUS, MIN_RADIUS + speed * 0.018),
      );
      const node = nodes[nextSlot];
      nextSlot = (nextSlot + 1) % NODE_COUNT;

      node.x = x;
      node.y = y;
      // Subtle spring inertia pushes droplets slightly along sweep direction.
      node.vx = vx * 0.12;
      node.vy = vy * 0.12;
      node.peakR = radius;
      node.r = radius * 0.92;
      node.age = 0;
      node.life = 0.42 + Math.random() * 0.08;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      let aliveCount = 0;
      for (let i = 0; i < NODE_COUNT; i++) {
        const node = nodes[i];
        if (node.age >= node.life || node.peakR <= 0) {
          node.r = 0;
          syncCircle(i, node);
          continue;
        }

        node.age += dt;
        const t = node.age / node.life;
        if (t >= 1) {
          node.r = 0;
          syncCircle(i, node);
          continue;
        }

        // Viscous damping + swift droplet pinch-off decay (~420–500ms).
        const drag = Math.exp(-7.5 * dt);
        node.vx *= drag;
        node.vy *= drag;
        node.x += node.vx * dt;
        node.y += node.vy * dt;

        // Brief elastic swell on spawn, then sharp taper so metaball neck snaps cleanly.
        const curve = t < 0.12 ? 0.92 + (t / 0.12) * 0.14 : 1.06 * Math.pow(1 - (t - 0.12) / 0.88, 1.38);
        node.r = node.peakR * curve;

        if (node.r > 0.1) {
          aliveCount++;
          syncCircle(i, node);
        } else {
          node.r = 0;
          syncCircle(i, node);
        }
      }

      if (aliveCount === 0) {
        prevTime = 0;
        fillRect.style.opacity = "0";
        return;
      }

      fillRect.style.opacity = "1";
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        event.buttons ||
        (event.target instanceof Element && event.target.closest("dialog[open]"))
      ) {
        lastPos = null;
        return;
      }

      const hostRect = word.getBoundingClientRect();
      const inside =
        event.clientX >= hostRect.left - OUTER_HIT_MARGIN &&
        event.clientX <= hostRect.right + OUTER_HIT_MARGIN &&
        event.clientY >= hostRect.top - OUTER_HIT_MARGIN &&
        event.clientY <= hostRect.bottom + OUTER_HIT_MARGIN;

      if (!inside) {
        lastPos = null;
        return;
      }

      const x = event.clientX - hostRect.left;
      const y = event.clientY - hostRect.top;
      const now = performance.now();

      // Gently tilt the high-contrast gradient toward the cursor for glossy depth.
      const nx = Math.max(0, Math.min(1, x / Math.max(hostW, 1)));
      grad.setAttribute("x1", `${Math.max(0, (nx - 0.45) * 100).toFixed(1)}%`);
      grad.setAttribute("x2", `${Math.min(100, (nx + 0.45) * 100).toFixed(1)}%`);

      if (!lastPos) {
        spawnNode(x, y, 0, 0, 0);
        lastPos = { x, y };
        lastTime = now;
        ensureLoop();
        return;
      }

      const dx = x - lastPos.x;
      const dy = y - lastPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return;

      const elapsedSec = Math.max((now - lastTime) / 1000, 0.008);
      const speed = dist / elapsedSec;
      const vx = dx / elapsedSec;
      const vy = dy / elapsedSec;

      // Sub-step interpolation during fast sweeps keeps the gooey ribbon connected.
      const step = 11;
      const count = Math.min(8, Math.max(1, Math.ceil(dist / step)));
      for (let i = 1; i <= count; i++) {
        const ratio = i / count;
        spawnNode(lastPos.x + dx * ratio, lastPos.y + dy * ratio, vx, vy, speed);
      }

      lastPos = { x, y };
      lastTime = now;
      ensureLoop();
    };

    const handleLeave = () => {
      lastPos = null;
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      resetNodes();

      if (!preference.matches) return;

      measureAndAlign();
      void document.fonts.ready.then(() => {
        if (active && preference.matches) measureAndAlign();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active && preference.matches) measureAndAlign();
      });
      resizeObserver.observe(word);

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      hero.addEventListener("pointerenter", handlePointerMove, opts);
      hero.addEventListener("pointermove", handlePointerMove, opts);
      hero.addEventListener("pointerleave", handleLeave, opts);
      hero.addEventListener("pointercancel", handleLeave, opts);
      window.addEventListener("blur", handleLeave, opts);
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) resetNodes();
        },
        opts,
      );
    };

    const applyGradPalette = (dark: boolean) => {
      const stops = grad.querySelectorAll("stop");
      if (stops.length < 4) return;
      if (dark) {
        stops[0].setAttribute("stop-color", "#946E48");
        stops[1].setAttribute("stop-color", "#B58A5C");
        stops[2].setAttribute("stop-color", "#BD9368");
        stops[3].setAttribute("stop-color", "#DDD9CF");
      } else {
        stops[0].setAttribute("stop-color", "#161824");
        stops[1].setAttribute("stop-color", "#161824");
        stops[2].setAttribute("stop-color", "#3443A6");
        stops[3].setAttribute("stop-color", "#3848AD");
      }
    };

    applyGradPalette(readDomTheme() === "dark");
    const unsubscribeTheme = subscribeToTheme((nextTheme) => {
      applyGradPalette(nextTheme === "dark");
    });

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      unsubscribeTheme();
      listeners?.abort();
      resizeObserver?.disconnect();
      preference.removeEventListener("change", setup);
      resetNodes();
    };
  }, []);

  return (
    <span
      ref={wordRef}
      data-title-enter
      style={{
        position: "relative",
        color: "var(--hero-name-color, #161824)",
      }}
    >
      Soumen
      <svg
        ref={svgRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          overflow: "visible",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        <defs>
          <filter
            id="soumen-goo"
            ref={filterRef}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 34 -14"
              result="goo"
            />
          </filter>

          <linearGradient
            id="soumen-liquid-grad"
            ref={gradRef}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#172554" />
            <stop offset="34%" stopColor="#4338CA" />
            <stop offset="68%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#E0E7FF" />
          </linearGradient>

          <clipPath id="soumen-text-clip">
            <text ref={clipTextRef} x="0" y="0">
              Soumen
            </text>
          </clipPath>

          <mask
            id="soumen-liquid-mask"
            ref={maskRef}
            maskUnits="userSpaceOnUse"
          >
            <g filter="url(#soumen-goo)">
              {INDICES.map((index) => (
                <circle
                  key={index}
                  ref={(el) => {
                    circleRefs.current[index] = el;
                  }}
                  cx="0"
                  cy="0"
                  r="0"
                  fill="#ffffff"
                />
              ))}
            </g>
          </mask>
        </defs>

        <g clipPath="url(#soumen-text-clip)">
          <rect
            ref={rectRef}
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="url(#soumen-liquid-grad)"
            mask="url(#soumen-liquid-mask)"
            style={{ opacity: 0 }}
          />
        </g>
      </svg>
    </span>
  );
}
