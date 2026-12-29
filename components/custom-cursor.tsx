"use client";

import { useEffect, useRef } from "react";
import "./custom-cursor.css";

const POINTER_QUERY =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const NATIVE_TARGETS =
  "input,textarea,select,[contenteditable]:not([contenteditable='false']),video[controls],iframe,dialog[open]";
const ACTION_TARGETS = "a[href],button,[role='button'],[data-cursor]";

const LERP_FACTOR = 0.16;

const PILL_LABELS: Record<string, string> = {
  PLAY: "PLAY",
  SCRUB: "SCRUB",
  DRAG: "↔ DRAG",
  VIEW: "VIEW",
  COPY: "COPY",
  COPIED: "COPIED ✓",
};

function normalizeCursorState(raw: string | undefined): string | null {
  if (!raw) return null;
  const upper = raw.toUpperCase();
  return upper in PILL_LABELS ? upper : null;
}

function isPillState(state: string) {
  return state in PILL_LABELS;
}

/**
 * Dual-layer precision dot + trailing outline ring custom cursor with
 * contextual action labels (PLAY, SCRUB, DRAG, VIEW, COPY, COPIED).
 * Zero magnetic pull, zero mix-blend-mode text discoloration.
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const followerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const follower = followerRef.current;
    const label = labelRef.current;
    if (!dot || !follower || !label) return;

    const root = document.documentElement;
    const preference = window.matchMedia(POINTER_QUERY);

    let tx = -100;
    let ty = -100;
    let fx = -100;
    let fy = -100;
    let currentState = "default";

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
    };

    const applyState = (state: string) => {
      if (currentState === state) return;
      currentState = state;
      dot.dataset.state = state;
      follower.dataset.state = state;
      if (isPillState(state)) {
        label.textContent = PILL_LABELS[state];
      }
    };

    const updateContextAtPoint = (x: number, y: number) => {
      const target = document.elementFromPoint(x, y);
      if (
        !target ||
        target.closest(NATIVE_TARGETS) ||
        document.fullscreenElement
      ) {
        setVisible(false);
        return;
      }

      if (target.closest("[data-custom-cursor-suppress]")) {
        applyState("suppressed");
        setVisible(true);
        return;
      }

      const candidate = target.closest<HTMLElement>(ACTION_TARGETS);
      const action = candidate?.matches(":disabled,[aria-disabled='true']")
        ? null
        : candidate;

      const cursorAttr = normalizeCursorState(
        target.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ??
          action?.dataset.cursor,
      );

      let nextState = "default";
      if (cursorAttr) {
        nextState = cursorAttr;
      } else if (action) {
        nextState = action.closest(".site-header") ? "nav" : "link";
      }

      applyState(nextState);
      setVisible(true);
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

      if (Math.hypot(tx - fx, ty - fy) < 0.2) {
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

      tx = event.clientX;
      ty = event.clientY;

      // Exact 1:1 zero-lag precision inner dot.
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`;

      if (!initialized) {
        fx = tx;
        fy = ty;
        follower.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%)`;
        initialized = true;
      }

      updateContextAtPoint(tx, ty);
      ensureLoop();
    };

    const handleClickRefresh = () => {
      if (!initialized || !visible) return;
      // Re-evaluate context right after clicks (e.g., COPY -> COPIED ✓).
      window.setTimeout(() => {
        if (active && initialized) updateContextAtPoint(tx, ty);
      }, 20);
    };

    const handleScroll = () => {
      if (initialized && visible) {
        updateContextAtPoint(tx, ty);
      }
    };

    const handleMouseEnter = (event: MouseEvent) => {
      if (!preference.matches) return;
      tx = event.clientX;
      ty = event.clientY;
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`;
      if (!initialized) {
        fx = tx;
        fy = ty;
        follower.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%)`;
        initialized = true;
      }
      updateContextAtPoint(tx, ty);
      ensureLoop();
    };

    const handleMouseLeave = (event: MouseEvent) => {
      if (!event.relatedTarget) {
        hideAll();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") hideAll();
    };

    const setup = () => {
      listeners?.abort();
      hideAll();
      if (!preference.matches) return;

      listeners = new AbortController();
      const opts = { passive: true, signal: listeners.signal };
      window.addEventListener("pointermove", handleMove, opts);
      window.addEventListener("pointerover", handleMove, opts);
      window.addEventListener("click", handleClickRefresh, opts);
      window.addEventListener("scroll", handleScroll, {
        ...opts,
        capture: true,
      });
      window.addEventListener("resize", handleScroll, opts);
      document.addEventListener("mouseenter", handleMouseEnter, opts);
      document.addEventListener("mouseleave", handleMouseLeave, opts);
      window.addEventListener("blur", hideAll, opts);
      document.addEventListener("keydown", handleKeyDown, opts);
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
    <>
      <div className="cc-follower" ref={followerRef} aria-hidden="true">
        <span className="cc-follower-shape">
          <span className="cc-label" ref={labelRef} />
        </span>
      </div>
      <div className="cc-dot" ref={dotRef} aria-hidden="true">
        <span className="cc-dot-inner" />
      </div>
    </>
  );
}
