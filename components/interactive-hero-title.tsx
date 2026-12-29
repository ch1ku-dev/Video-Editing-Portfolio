"use client";

import { useEffect, useRef } from "react";
import { readDomTheme, subscribeToTheme } from "./theme";
import "./interactive-hero-title.css";

const FIRST_CHARS = Array.from("Soumen");
const FIRST_COUNT = FIRST_CHARS.length;

const INTERACTIVE_QUERY = "(prefers-reduced-motion: no-preference)";
const INFLUENCE_RADIUS = 115;
const LERP_FACTOR = 0.16;
const SHIMMER_DELAY_MS = 900;
const SHIMMER_DURATION_MS = 850;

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
  const firstWordRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const word = firstWordRef.current;
    if (!word) return;

    const preference = window.matchMedia(INTERACTIVE_QUERY);
    let isDark = readDomTheme() === "dark";
    let centers: number[] = [];
    const influences = new Array<number>(FIRST_COUNT).fill(0);
    let targetX: number | null = null;
    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let listeners: AbortController | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let shimmerTimeout = 0;
    let shimmerStart = 0;
    let shimmerRunning = false;
    let hasShimmered = false;

    const clearStyles = () => {
      for (let i = 0; i < charRefs.current.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;
        el.style.transform = "";
        el.style.color = "";
      }
      influences.fill(0);
    };

    const unsubscribeTheme = subscribeToTheme((next) => {
      isDark = next === "dark";
      clearStyles();
    });

    const measure = () => {
      const box = word.getBoundingClientRect();
      centers = charRefs.current.map((el) => {
        if (!el) return -9999;
        const r = el.getBoundingClientRect();
        return r.left - box.left + r.width / 2;
      });
    };

    const stopShimmer = () => {
      if (shimmerTimeout) {
        window.clearTimeout(shimmerTimeout);
        shimmerTimeout = 0;
      }
      shimmerRunning = false;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active) return;

      if (shimmerRunning) {
        const elapsed = now - shimmerStart;
        const t = elapsed / SHIMMER_DURATION_MS;
        if (t >= 1) {
          shimmerRunning = false;
          targetX = null;
        } else {
          const eased = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const span = Math.max(word.getBoundingClientRect().width, 160);
          targetX = -48 + eased * (span + 96);
        }
      }

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;
      const factor = 1 - Math.pow(1 - LERP_FACTOR, dt * 60);
      const sigma = INFLUENCE_RADIUS * 0.56;
      const twoSigmaSq = 2 * sigma * sigma;

      let moving = false;

      for (let i = 0; i < FIRST_COUNT; i++) {
        const el = charRefs.current[i];
        if (!el) continue;

        let target = 0;
        if (targetX !== null) {
          const dx = (centers[i] ?? -9999) - targetX;
          if (Math.abs(dx) < INFLUENCE_RADIUS * 1.8) {
            target = Math.exp(-(dx * dx) / twoSigmaSq);
          }
        }

        const next = influences[i] + (target - influences[i]) * factor;
        influences[i] = Math.abs(next) < 0.002 && target === 0 ? 0 : next;
        const w = influences[i];

        if (w > 0.002) {
          moving = true;
          const liftY = -5 * w;
          const scale = 1 + 0.045 * w;
          el.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
          el.style.color = mixRgb(
            isDark ? DARK_FIRST_BASE : LIGHT_FIRST_BASE,
            isDark ? DARK_FIRST_PEAK : LIGHT_FIRST_PEAK,
            w,
          );
        } else {
          if (el.style.transform !== "") el.style.transform = "";
          if (el.style.color !== "") el.style.color = "";
        }
      }

      if (moving || targetX !== null || shimmerRunning) {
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

    const setTargetFromClientX = (clientX: number) => {
      stopShimmer();
      if (centers.length === 0) measure();
      const box = word.getBoundingClientRect();
      targetX = clientX - box.left;
      ensureLoop();
    };

    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      stopShimmer();
      measure();
      const box = word.getBoundingClientRect();
      targetX = event.clientX - box.left;
      ensureLoop();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      setTargetFromClientX(event.clientX);
    };

    const onPointerLeave = () => {
      stopShimmer();
      targetX = null;
      ensureLoop();
    };

    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      stopShimmer();
      measure();
      const box = word.getBoundingClientRect();
      targetX = touch.clientX - box.left;
      ensureLoop();
    };

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      setTargetFromClientX(touch.clientX);
    };

    const onTouchEnd = () => {
      stopShimmer();
      targetX = null;
      ensureLoop();
    };

    const setup = () => {
      listeners?.abort();
      resizeObserver?.disconnect();
      stopShimmer();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      targetX = null;
      clearStyles();

      if (!preference.matches) return;

      measure();
      void document.fonts.ready.then(() => {
        if (active && preference.matches) measure();
      });

      resizeObserver = new ResizeObserver(() => {
        if (active && preference.matches) measure();
      });
      resizeObserver.observe(word);

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      word.addEventListener("pointerenter", onPointerEnter, opts);
      word.addEventListener("pointermove", onPointerMove, opts);
      word.addEventListener("pointerleave", onPointerLeave, opts);
      word.addEventListener("pointercancel", onPointerLeave, opts);
      word.addEventListener("touchstart", onTouchStart, opts);
      word.addEventListener("touchmove", onTouchMove, opts);
      word.addEventListener("touchend", onTouchEnd, opts);
      word.addEventListener("touchcancel", onTouchEnd, opts);

      // Subtle one-time shimmer wave after hero entrance so mobile users notice it is interactive.
      if (!hasShimmered && window.matchMedia("(pointer: coarse)").matches) {
        hasShimmered = true;
        shimmerTimeout = window.setTimeout(() => {
          shimmerTimeout = 0;
          if (!active || !preference.matches) return;
          measure();
          shimmerRunning = true;
          shimmerStart = performance.now();
          ensureLoop();
        }, SHIMMER_DELAY_MS);
      }
    };

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      unsubscribeTheme();
      stopShimmer();
      listeners?.abort();
      resizeObserver?.disconnect();
      preference.removeEventListener("change", setup);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearStyles();
    };
  }, []);

  return (
    <h1 id="hero-title" className="studio-hero-title" aria-label="Soumen Mandal.">
      <span className="studio-name-mask" aria-hidden="true">
        <span ref={firstWordRef} className="hero-title-line hero-title-first">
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
        <em className="hero-title-accent hero-accent-enter">Mandal.</em>
      </span>
    </h1>
  );
}
