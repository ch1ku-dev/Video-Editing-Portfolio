"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";
import "./interactive-hero-title.css";

const FIRST_CHARS = Array.from("Soumen");
const LAST_CHARS = Array.from("Mandal.");
const LAST_COUNT = LAST_CHARS.length;
const TOTAL_CHARS = FIRST_CHARS.length + LAST_COUNT;

const INTERACTIVE_QUERY =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const INFLUENCE_RADIUS = 115;
const LERP_FACTOR = 0.16;

const LIGHT_FIRST_BASE = [26, 29, 43] as const; // #1A1D2B
const LIGHT_FIRST_PEAK = [75, 91, 176] as const; // #4B5BB0
const DARK_FIRST_BASE = [221, 217, 207] as const; // #DDD9CF
const DARK_FIRST_PEAK = [200, 151, 101] as const; // #C89765

function mixRgb(
  base: readonly [number, number, number],
  peak: readonly [number, number, number],
  t: number,
): string {
  const r = Math.round(base[0] + (peak[0] - base[0]) * t);
  const g = Math.round(base[1] + (peak[1] - base[1]) * t);
  const b = Math.round(base[2] + (peak[2] - base[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function InteractiveHeroTitle() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const heading = headingRef.current;
    if (!heading) return;

    const preference = window.matchMedia(INTERACTIVE_QUERY);
    let isDark = readDomTheme() === "dark";
    let centers: Array<{ x: number; y: number }> = [];
    const influences = new Array<number>(TOTAL_CHARS).fill(0);
    let pointer: { x: number; y: number } | null = null;
    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;

    const clearStyles = () => {
      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;
        el.style.transform = "";
        el.style.color = "";
        el.style.filter = "";
      }
      influences.fill(0);
    };

    const unsubscribeTheme = subscribeToTheme((next) => {
      isDark = next === "dark";
      clearStyles();
    });

    const measure = () => {
      const box = heading.getBoundingClientRect();
      centers = charRefs.current.map((el) => {
        if (!el) return { x: -9999, y: -9999 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top + r.height / 2,
        };
      });
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active) return;

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;
      const factor = 1 - Math.pow(1 - LERP_FACTOR, dt * 60);
      const sigma = INFLUENCE_RADIUS * 0.56;
      const twoSigmaSq = 2 * sigma * sigma;

      let moving = false;

      for (let i = 0; i < TOTAL_CHARS; i++) {
        const el = charRefs.current[i];
        if (!el) continue;

        let target = 0;
        if (pointer !== null) {
          const c = centers[i];
          if (c) {
            const dx = c.x - pointer.x;
            const dy = (c.y - pointer.y) * 1.1;
            const distSq = dx * dx + dy * dy;
            if (distSq < (INFLUENCE_RADIUS * 1.8) ** 2) {
              target = Math.exp(-distSq / twoSigmaSq);
            }
          }
        }

        const next = influences[i] + (target - influences[i]) * factor;
        influences[i] = Math.abs(next) < 0.002 && target === 0 ? 0 : next;
        const w = influences[i];

        if (w > 0.002) {
          moving = true;
          const isAccent = i >= FIRST_CHARS.length;
          const liftY = -5 * w;
          const scale = 1 + 0.045 * w;

          if (isAccent) {
            const tilt = -2 * w;
            const brightness = 1 + 0.12 * w;
            el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`;
            el.style.filter = `brightness(${brightness.toFixed(3)})`;
          } else {
            el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
            el.style.color = mixRgb(
              isDark ? DARK_FIRST_BASE : LIGHT_FIRST_BASE,
              isDark ? DARK_FIRST_PEAK : LIGHT_FIRST_PEAK,
              w,
            );
          }
        } else {
          if (el.style.transform !== "") el.style.transform = "";
          if (el.style.color !== "") el.style.color = "";
          if (el.style.filter !== "") el.style.filter = "";
        }
      }

      if (moving || pointer !== null) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevTime = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      measure();
      const box = heading.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      ensureLoop();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (centers.length === 0) measure();
      const box = heading.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      ensureLoop();
    };

    const onPointerLeave = () => {
      pointer = null;
      ensureLoop();
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      pointer = null;
      clearStyles();

      if (!preference.matches) return;

      measure();
      void document.fonts.ready.then(() => {
        if (active && preference.matches) measure();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active && preference.matches) measure();
      });
      resizeObserver.observe(heading);

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      heading.addEventListener("pointerenter", onPointerEnter, opts);
      heading.addEventListener("pointermove", onPointerMove, opts);
      heading.addEventListener("pointerleave", onPointerLeave, opts);
      heading.addEventListener("pointercancel", onPointerLeave, opts);
    };

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      unsubscribeTheme();
      listeners?.abort();
      resizeObserver?.disconnect();
      preference.removeEventListener("change", setup);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearStyles();
    };
  }, []);

  return (
    <h1
      ref={headingRef}
      id="hero-title"
      className="studio-hero-title"
      aria-label="Soumen Mandal."
    >
      <span className="studio-name-mask" aria-hidden="true">
        <span className="hero-title-line hero-title-first">
          {FIRST_CHARS.map((char, index) => (
            <span
              key={`f-${index}`}
              className="hero-char-enter"
              style={{ ["--enter-index" as string]: index }}
            >
              <span
                ref={(el) => {
                  charRefs.current[index] = el;
                }}
                className="hero-char hero-char-first"
              >
                {char}
              </span>
            </span>
          ))}
        </span>
      </span>
      <span className="studio-name-mask" aria-hidden="true">
        <em className="hero-title-line hero-title-accent">
          {LAST_CHARS.map((char, index) => {
            const globalIndex = FIRST_CHARS.length + index;
            return (
              <span
                key={`l-${index}`}
                className="hero-char-enter"
                style={{ ["--enter-index" as string]: globalIndex }}
              >
                <span
                  ref={(el) => {
                    charRefs.current[globalIndex] = el;
                  }}
                  className="hero-char hero-char-accent"
                  style={{
                    ["--char-count" as string]: LAST_COUNT,
                    ["--char-index" as string]: index,
                  }}
                >
                  {char}
                </span>
              </span>
            );
          })}
        </em>
      </span>
    </h1>
  );
}
