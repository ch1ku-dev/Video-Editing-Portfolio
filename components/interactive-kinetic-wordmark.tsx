"use client";

import { useEffect, useRef } from "react";

const INTERACTIVE_QUERY =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";

const BASE_RGB = [43, 58, 140] as const; // #2B3A8C
const MID_RGB = [63, 70, 200] as const; // #3F46C8
const PEAK_RGB = [82, 92, 235] as const; // #525CEB
const FALLOFF_RADIUS = 230;
const DAMPING_LERP = 0.075;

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

    let centers: number[] = [];
    let letterInfluences: number[] = [];
    let sigma = FALLOFF_RADIUS;

    let targetX = 0;
    let targetStrength = 0;
    let curX = 0;
    let strength = 0;

    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let initialized = false;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;

    const measure = () => {
      const box = container.getBoundingClientRect();
      // Wide overlapping Gaussian radius (~230px on desktop) so 3–4 letters glide together.
      sigma = Math.min(FALLOFF_RADIUS, Math.max(110, box.width * 0.34));

      centers = charRefs.current.map((el) => {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        return r.left - box.left + r.width / 2;
      });

      if (letterInfluences.length !== charRefs.current.length) {
        letterInfluences = new Array<number>(charRefs.current.length).fill(0);
      }
    };

    const clearStyles = () => {
      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;
        el.style.transform = "";
        el.style.color = "";
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      // Refresh-rate normalized silky damping (0.075 lerp per 60Hz frame).
      const factor = 1 - Math.pow(1 - DAMPING_LERP, dt * 60);

      curX += (targetX - curX) * factor;
      strength += (targetStrength - strength) * factor;

      const twoSigmaSq = 2 * sigma * sigma;
      let anyActive = false;

      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;

        const dx = centers[i] - curX;
        const desired =
          targetStrength > 0 || strength > 0.0005
            ? Math.exp(-(dx * dx) / twoSigmaSq) * strength
            : 0;

        // Smooth each letter's own influence so lift, scale, and tint glide cleanly to 0.
        const current = (letterInfluences[i] ?? 0) + (desired - (letterInfluences[i] ?? 0)) * factor;
        letterInfluences[i] = current;

        if (current < 0.001 && desired < 0.001) {
          letterInfluences[i] = 0;
          if (el.style.transform !== "") el.style.transform = "";
          if (el.style.color !== "") el.style.color = "";
          continue;
        }

        anyActive = true;

        const liftY = -12 * current;
        const scaleY = 1 + 0.045 * current;
        el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scaleY(${scaleY.toFixed(4)})`;

        // Rich, cohesive tonal shift: #2B3A8C -> #3F46C8 -> #525CEB (no harsh white slice).
        let r: number;
        let g: number;
        let b: number;
        if (current < 0.5) {
          const t = current * 2;
          r = Math.round(BASE_RGB[0] + (MID_RGB[0] - BASE_RGB[0]) * t);
          g = Math.round(BASE_RGB[1] + (MID_RGB[1] - BASE_RGB[1]) * t);
          b = Math.round(BASE_RGB[2] + (MID_RGB[2] - BASE_RGB[2]) * t);
        } else {
          const t = (current - 0.5) * 2;
          r = Math.round(MID_RGB[0] + (PEAK_RGB[0] - MID_RGB[0]) * t);
          g = Math.round(MID_RGB[1] + (PEAK_RGB[1] - MID_RGB[1]) * t);
          b = Math.round(MID_RGB[2] + (PEAK_RGB[2] - MID_RGB[2]) * t);
        }
        el.style.color = `rgb(${r}, ${g}, ${b})`;
      }

      if (!anyActive && targetStrength === 0 && strength < 0.001) {
        strength = 0;
        prevTime = 0;
        initialized = false;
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

      if (!initialized) {
        measure();
        curX = targetX = px;
        initialized = true;
      } else {
        targetX = px;
      }

      targetStrength = 1;
      ensureLoop();
    };

    const handleLeave = () => {
      // Smoothly decay target to 0 inside RAF rather than snapping values.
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
      initialized = false;
      letterInfluences.fill(0);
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
