"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const BASE_RGB = [43, 58, 140] as const; // #2B3A8C
const MID_RGB = [55, 48, 163] as const; // #3730A3
const PEAK_RGB = [79, 70, 229] as const; // #4F46E5
const INFLUENCE_SIGMA = 140;

export interface InteractiveKineticWordmarkProps {
  text?: string;
  className?: string;
}

export function InteractiveKineticWordmark({
  text = "SOUMEN.",
  className,
}: InteractiveKineticWordmarkProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const chars = Array.from(text);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const preference = window.matchMedia(INTERACTIVE_QUERY);

    let centers: Array<{ x: number; left: number; top: number; height: number }> = [];
    let width = 1;
    let sigma = 140;

    let targetX = 0;
    let targetStrength = 0;

    let curX = 0;
    let prevCurX = 0;
    let velX = 0;
    let strength = 0;

    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let initialized = false;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;

    const measure = () => {
      const box = container.getBoundingClientRect();
      width = Math.max(box.width, 1);
      // Fixed tactile falloff radius (~140px) scaled gently down only on tiny screens.
      sigma = Math.min(INFLUENCE_SIGMA, Math.max(76, width * 0.22));

      centers = charRefs.current.map((el) => {
        if (!el) return { x: 0, left: 0, top: 0, height: 1 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left - box.left + r.width / 2,
          left: r.left - box.left,
          top: r.top - box.top,
          height: Math.max(r.height, 1),
        };
      });
    };

    const clearStyles = () => {
      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;
        el.style.transform = "";
        el.style.backgroundImage = "";
        el.style.webkitBackgroundClip = "";
        el.style.backgroundClip = "";
        el.style.color = "";
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      // Refresh-rate normalized spring damping (~0.14 lerp per 60Hz frame).
      const frameRatio = dt * 60;
      const posFactor = 1 - Math.pow(1 - 0.14, frameRatio);
      const strengthFactor =
        1 - Math.pow(1 - (targetStrength > strength ? 0.18 : 0.11), frameRatio);

      prevCurX = curX;
      curX += (targetX - curX) * posFactor;
      strength += (targetStrength - strength) * strengthFactor;

      const rawVelX = dt > 0 ? (curX - prevCurX) / dt : 0;
      velX += (rawVelX - velX) * (1 - Math.pow(1 - 0.16, frameRatio));

      // Velocity tilt clamped smoothly within ±5deg.
      const skewBase = Math.max(-5, Math.min(5, velX * 0.0055));

      const twoSigmaSq = 2 * sigma * sigma;
      let anyActive = false;

      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        const info = centers[i];
        if (!el || !info) continue;

        const dx = info.x - curX;
        const bell = Math.exp(-(dx * dx) / twoSigmaSq);
        const influence = bell * strength;

        if (influence < 0.002) {
          el.style.transform = "";
          el.style.backgroundImage = "";
          el.style.webkitBackgroundClip = "";
          el.style.backgroundClip = "";
          el.style.color = "";
          continue;
        }

        anyActive = true;

        // Tactile wave lift, horizontal magnetic spread (±4px), elastic squash/stretch, & velocity tilt.
        const liftY = -20 * influence;
        const spreadNorm = Math.max(-1, Math.min(1, dx / Math.max(sigma, 1)));
        const pushX = spreadNorm * 4 * Math.sin(Math.min(1, Math.abs(dx) / Math.max(sigma, 1)) * Math.PI) * strength;
        const scaleY = 1 + 0.11 * influence;
        const scaleX = 1 - 0.03 * influence;
        const skew = skewBase * Math.min(1, bell * 1.18) * strength;

        el.style.transform = `translate3d(${pushX.toFixed(2)}px, ${liftY.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) skewX(${skew.toFixed(2)}deg)`;

        // High-contrast color shift: #2B3A8C -> #3730A3 -> #4F46E5 at wave peak.
        let r: number;
        let g: number;
        let b: number;
        if (influence < 0.5) {
          const t = influence * 2;
          r = Math.round(BASE_RGB[0] + (MID_RGB[0] - BASE_RGB[0]) * t);
          g = Math.round(BASE_RGB[1] + (MID_RGB[1] - BASE_RGB[1]) * t);
          b = Math.round(BASE_RGB[2] + (MID_RGB[2] - BASE_RGB[2]) * t);
        } else {
          const t = (influence - 0.5) * 2;
          r = Math.round(MID_RGB[0] + (PEAK_RGB[0] - MID_RGB[0]) * t);
          g = Math.round(MID_RGB[1] + (PEAK_RGB[1] - MID_RGB[1]) * t);
          b = Math.round(MID_RGB[2] + (PEAK_RGB[2] - MID_RGB[2]) * t);
        }
        const baseCss = `rgb(${r}, ${g}, ${b})`;

        // Tight, sharp ~35px angled diagonal specular glint clipped strictly inside each glyph.
        const glintPos = curX - info.left;
        const glintAlpha = (0.72 * strength * Math.min(1, bell * 1.2)).toFixed(3);
        const edgeAlpha = (0.28 * strength * Math.min(1, bell * 1.2)).toFixed(3);

        el.style.backgroundImage = `linear-gradient(118deg, transparent ${(glintPos - 26).toFixed(1)}px, rgba(165, 180, 252, ${edgeAlpha}) ${(glintPos - 13).toFixed(1)}px, rgba(238, 242, 255, ${glintAlpha}) ${glintPos.toFixed(1)}px, rgba(165, 180, 252, ${edgeAlpha}) ${(glintPos + 13).toFixed(1)}px, transparent ${(glintPos + 26).toFixed(1)}px), linear-gradient(${baseCss}, ${baseCss})`;
        el.style.webkitBackgroundClip = "text";
        el.style.backgroundClip = "text";
        el.style.color = "transparent";
      }

      if (!anyActive && targetStrength === 0 && strength < 0.002) {
        strength = 0;
        velX = 0;
        prevTime = 0;
        clearStyles();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleEnterOrMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = container.getBoundingClientRect();
      const px = event.clientX - box.left;

      if (!initialized || strength < 0.005) {
        measure();
        curX = prevCurX = targetX = px;
        velX = 0;
        initialized = true;
      } else {
        targetX = px;
      }

      targetStrength = 1;
      ensureLoop();
    };

    const handleLeave = () => {
      targetStrength = 0;
      ensureLoop();
    };

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      strength = 0;
      targetStrength = 0;
      velX = 0;
      initialized = false;
      clearStyles();
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      stop();

      if (!preference.matches) return;

      measure();
      void document.fonts.ready.then(() => {
        if (active && preference.matches) measure();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active && preference.matches) measure();
      });
      resizeObserver.observe(container);

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      container.addEventListener("pointerenter", handleEnterOrMove, opts);
      container.addEventListener("pointermove", handleEnterOrMove, opts);
      container.addEventListener("pointerleave", handleLeave, opts);
      container.addEventListener("pointercancel", handleLeave, opts);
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
  }, [text]);

  return (
    <div
      ref={containerRef}
      className={className ? `kinetic-wordmark ${className}` : "kinetic-wordmark"}
      role="img"
      aria-label={text}
    >
      {chars.map((char, index) => (
        <span
          key={`${char}-${index}`}
          ref={(el) => {
            charRefs.current[index] = el;
          }}
          className="kinetic-wordmark-char"
          aria-hidden="true"
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </div>
  );
}
