"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const BASE_RGB = [43, 58, 140] as const; // #2B3A8C
const PEAK_RGB = [79, 70, 229] as const; // #4F46E5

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
    let targetY = 0;
    let targetStrength = 0;

    let curX = 0;
    let curY = 0;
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
      sigma = Math.max(width * 0.145, 92);

      centers = charRefs.current.map((el) => {
        if (!el) return { x: 0, left: 0, top: 0, height: 1 };
        // Measure un-transformed layout box cleanly.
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

      // Refresh-rate independent exponential damping for silky liquid glide.
      const posFactor = 1 - Math.exp(-13 * dt);
      const strengthFactor = 1 - Math.exp(-(targetStrength > strength ? 14 : 7.5) * dt);

      prevCurX = curX;
      curX += (targetX - curX) * posFactor;
      curY += (targetY - curY) * posFactor;
      strength += (targetStrength - strength) * strengthFactor;

      const rawVelX = dt > 0 ? (curX - prevCurX) / dt : 0;
      velX += (rawVelX - velX) * (1 - Math.exp(-10 * dt));

      // Velocity tilt clamped smoothly within ±4deg.
      const skewBase = Math.max(-4, Math.min(4, velX * 0.0045));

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

        const liftY = -14 * influence;
        const scaleY = 1 + 0.09 * influence;
        const scaleX = 1 - 0.02 * influence;
        const skew = skewBase * Math.min(1, bell * 1.15) * strength;

        el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) skewX(${skew.toFixed(2)}deg)`;

        // Smooth color interpolation from #2B3A8C to electric indigo #4F46E5.
        const r = Math.round(BASE_RGB[0] + (PEAK_RGB[0] - BASE_RGB[0]) * influence);
        const g = Math.round(BASE_RGB[1] + (PEAK_RGB[1] - BASE_RGB[1]) * influence);
        const b = Math.round(BASE_RGB[2] + (PEAK_RGB[2] - BASE_RGB[2]) * influence);
        const baseCss = `rgb(${r}, ${g}, ${b})`;

        // Cursor-following luminous periwinkle-white radial specular sheen clipped to each glyph.
        const localX = curX - info.left;
        const localY = curY - info.top - liftY;
        const sheenRadius = Math.max(info.height * 0.95, 110);
        const glossAlpha = (0.78 * strength * Math.min(1, bell * 1.25)).toFixed(3);
        const haloAlpha = (0.38 * strength * Math.min(1, bell * 1.25)).toFixed(3);

        el.style.backgroundImage = `radial-gradient(circle ${sheenRadius.toFixed(0)}px at ${localX.toFixed(1)}px ${localY.toFixed(1)}px, rgba(232, 237, 255, ${glossAlpha}) 0%, rgba(165, 180, 252, ${haloAlpha}) 38%, rgba(79, 70, 229, 0) 72%), linear-gradient(${baseCss}, ${baseCss})`;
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
      const py = event.clientY - box.top;

      if (!initialized || strength < 0.005) {
        measure();
        curX = prevCurX = targetX = px;
        curY = targetY = py;
        velX = 0;
        initialized = true;
      } else {
        targetX = px;
        targetY = py;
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
