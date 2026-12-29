"use client";

import { useEffect, useRef } from "react";
import "./custom-cursor.css";

const POINTER_QUERY =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const SUPPRESS_TARGETS =
  "input,textarea,select,[contenteditable]:not([contenteditable='false']),video[controls],iframe,dialog[open]";

const LERP_FACTOR = 0.14;

/**
 * Lightweight, non-snapping lerp follower cursor.
 * Never locks onto, magnetizes, or distorts interactive controls.
 */
export function CustomCursor() {
  const followerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const follower = followerRef.current;
    if (!follower) return;

    const root = document.documentElement;
    const preference = window.matchMedia(POINTER_QUERY);

    let tx = -100;
    let ty = -100;
    let fx = -100;
    let fy = -100;
    let initialized = false;
    let visible = false;
    let rafId = 0;
    let prevTime = 0;
    let active = true;
    let listeners: AbortController | undefined;

    const setVisible = (show: boolean) => {
      if (visible === show) return;
      visible = show;
      root.classList.toggle("custom-cursor-active", show);
      follower.style.opacity = show ? "1" : "0";
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!active || !visible) {
        prevTime = 0;
        return;
      }

      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.05) : 1 / 60;
      prevTime = now;

      const factor = 1 - Math.pow(1 - LERP_FACTOR, dt * 60);
      fx += (tx - fx) * factor;
      fy += (ty - fy) * factor;

      follower.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) translate(-50%, -50%)`;

      if (Math.hypot(tx - fx, ty - fy) < 0.25) {
        fx = tx;
        fy = ty;
        follower.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) translate(-50%, -50%)`;
        prevTime = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (!rafId && active) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const hideAll = () => {
      setVisible(false);
      initialized = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        hideAll();
        return;
      }

      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (!target || target.closest(SUPPRESS_TARGETS) || document.fullscreenElement) {
        setVisible(false);
        return;
      }

      tx = event.clientX;
      ty = event.clientY;

      if (!initialized) {
        fx = tx;
        fy = ty;
        follower.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) translate(-50%, -50%)`;
        initialized = true;
      }

      setVisible(true);
      ensureLoop();
    };

    const handleMouseLeave = (event: MouseEvent) => {
      if (!event.relatedTarget) {
        hideAll();
      }
    };

    const setup = () => {
      listeners?.abort();
      hideAll();
      if (!preference.matches) return;

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      window.addEventListener("pointermove", handleMove, opts);
      document.addEventListener("mouseleave", handleMouseLeave, opts);
      window.addEventListener("blur", hideAll, opts);
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) hideAll();
        },
        opts,
      );
    };

    setup();
    preference.addEventListener("change", setup);

    return () => {
      active = false;
      listeners?.abort();
      preference.removeEventListener("change", setup);
      hideAll();
    };
  }, []);

  return (
    <div className="cc-follower" ref={followerRef} aria-hidden="true">
      <span className="cc-follower-ring" />
    </div>
  );
}
