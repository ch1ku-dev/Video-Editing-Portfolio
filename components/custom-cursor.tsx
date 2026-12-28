"use client";

import { useEffect, useRef } from "react";
import "./custom-cursor.css";

const POINTER_QUERY =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const NATIVE_TARGETS =
  "input,textarea,select,[contenteditable]:not([contenteditable='false']),video[controls],iframe,dialog[open]";
const ACTION_TARGETS = "a[href],button,[role='button'],[data-cursor]";

const PILL_LABELS: Record<string, string> = {
  SCRUB: "SCRUB",
  DRAG: "◂ DRAG ▸",
  COPY: "COPY",
  COPIED: "COPIED ✓",
};

type Surface = { element: HTMLElement; box: DOMRect };
type SurfaceKind = "magnet" | "depth" | "scene";

function clearSurface(surface: Surface | null, kind: SurfaceKind) {
  if (!surface) return;
  surface.element.style.removeProperty(`--${kind}-x`);
  surface.element.style.removeProperty(`--${kind}-y`);
}

function isPillState(state: string) {
  return state in PILL_LABELS;
}

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const followerRef = useRef<HTMLDivElement>(null);
  const rotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const follower = followerRef.current;
    const rot = rotRef.current;
    const label = labelRef.current;
    if (!dot || !follower || !rot || !label) return;

    const root = document.documentElement;
    const preference = window.matchMedia(POINTER_QUERY);

    let magnet: Surface | null = null;
    let depth: Surface | null = null;
    let scene: Surface | null = null;

    let tx = -100;
    let ty = -100;
    let fx = -100;
    let fy = -100;
    let svx = 0;
    let svy = 0;
    let curAngle = 0;
    let curSx = 1;
    let curSy = 1;
    let currentState = "default";

    let initialized = false;
    let visible = false;
    let rafId = 0;
    let prevTime = 0;
    let boundsChanged = false;
    let active = true;
    let listeners: AbortController | undefined;

    const selectSurface = (
      previous: Surface | null,
      element: HTMLElement | null,
      kind: SurfaceKind,
    ) => {
      if (previous?.element === element) {
        if (boundsChanged) previous.box = element.getBoundingClientRect();
        return previous;
      }
      clearSurface(previous, kind);
      return element ? { element, box: element.getBoundingClientRect() } : null;
    };

    const setSurface = (surface: Surface | null, kind: SurfaceKind) => {
      if (!surface) return;
      const { element, box } = surface;
      const px = Math.max(
        -1,
        Math.min(1, ((tx - box.left) / Math.max(box.width, 1)) * 2 - 1),
      );
      const py = Math.max(
        -1,
        Math.min(1, ((ty - box.top) / Math.max(box.height, 1)) * 2 - 1),
      );
      element.style.setProperty(`--${kind}-x`, String(px));
      element.style.setProperty(`--${kind}-y`, String(py));
    };

    const setVisible = (show: boolean) => {
      if (visible === show) return;
      visible = show;
      root.classList.toggle("custom-cursor-active", show);
    };

    const clearSurfaces = () => {
      clearSurface(magnet, "magnet");
      clearSurface(depth, "depth");
      clearSurface(scene, "scene");
      magnet = depth = scene = null;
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
      if (!target || target.closest(NATIVE_TARGETS) || document.fullscreenElement) {
        clearSurfaces();
        setVisible(false);
        return;
      }

      const suppress = Boolean(target.closest("[data-custom-cursor-suppress]"));
      const inNavbar = Boolean(target.closest(".site-header"));
      const candidate = target.closest<HTMLElement>(ACTION_TARGETS);
      const action = candidate?.matches(":disabled,[aria-disabled='true']")
        ? null
        : candidate;

      magnet = selectSurface(
        magnet,
        inNavbar ? null : (action?.closest<HTMLElement>("[data-magnetic]") ?? null),
        "magnet",
      );
      depth = selectSurface(
        depth,
        target.closest<HTMLElement>("[data-depth]"),
        "depth",
      );
      scene = selectSurface(
        scene,
        target.closest<HTMLElement>("[data-scene]"),
        "scene",
      );
      boundsChanged = false;
      setSurface(magnet, "magnet");
      setSurface(depth, "depth");
      setSurface(scene, "scene");

      if (suppress) {
        applyState("suppressed");
        setVisible(true);
        return;
      }

      const cursorAttr = action?.dataset.cursor;
      const nextState = cursorAttr
        ? cursorAttr
        : action
          ? inNavbar
            ? "nav"
            : "link"
          : "default";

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

      // Damped spring follower (~0.22 lerp feel with subtle overshoot on settle).
      const prevFx = fx;
      const prevFy = fy;
      const stiffness = 280;
      const damping = 26;
      const ax = (tx - fx) * stiffness - svx * damping;
      const ay = (ty - fy) * stiffness - svy * damping;
      svx += ax * dt;
      svy += ay * dt;
      fx += svx * dt;
      fy += svy * dt;

      const velX = dt > 0 ? (fx - prevFx) / dt : 0;
      const velY = dt > 0 ? (fy - prevFy) / dt : 0;
      const speed = Math.hypot(velX, velY);

      // Squash & stretch only in ring/link modes so pill text always stays horizontal & crisp.
      const pillMode = isPillState(currentState) || currentState === "suppressed";
      let targetSx = 1;
      let targetSy = 1;

      if (!pillMode && speed > 14) {
        curAngle = Math.atan2(velY, velX) * (180 / Math.PI);
        targetSx = Math.min(1.45, 1 + speed * 0.00038);
        targetSy = Math.max(0.72, 1 / targetSx);
      }

      const shapeFactor = 1 - Math.pow(1 - 0.24, dt * 60);
      curSx += (targetSx - curSx) * shapeFactor;
      curSy += (targetSy - curSy) * shapeFactor;

      follower.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) translate(-50%, -50%)`;
      if (pillMode) {
        rot.style.transform = "rotate(0deg) scale(1, 1)";
      } else {
        rot.style.transform = `rotate(${curAngle.toFixed(1)}deg) scale(${curSx.toFixed(4)}, ${curSy.toFixed(4)})`;
      }

      const dist = Math.hypot(tx - fx, ty - fy);
      const settled =
        dist < 0.15 &&
        Math.hypot(svx, svy) < 3 &&
        Math.abs(curSx - 1) < 0.003 &&
        Math.abs(curSy - 1) < 0.003;

      if (settled) {
        fx = tx;
        fy = ty;
        svx = svy = 0;
        curSx = curSy = 1;
        follower.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) translate(-50%, -50%)`;
        rot.style.transform = pillMode ? "rotate(0deg) scale(1, 1)" : "rotate(0deg) scale(1, 1)";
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
      clearSurfaces();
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

      // Exact 1:1 zero-lag precision core dot.
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`;

      if (!initialized) {
        fx = tx;
        fy = ty;
        svx = svy = 0;
        curSx = curSy = 1;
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
      boundsChanged = true;
      if (initialized && visible) {
        updateContextAtPoint(tx, ty);
      }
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
      window.addEventListener("scroll", handleScroll, { ...opts, capture: true });
      window.addEventListener("resize", handleScroll, opts);
      document.addEventListener("mouseleave", handleMouseLeave, opts);
      document.addEventListener("mouseenter", () => {
        if (initialized) ensureLoop();
      }, opts);
      window.addEventListener("blur", hideAll, opts);
      document.addEventListener("keydown", handleKeyDown, opts);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) hideAll();
      }, opts);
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
        <div className="cc-follower-rot" ref={rotRef}>
          <span className="cc-follower-shape">
            <span className="cc-label" ref={labelRef} />
          </span>
        </div>
      </div>
      <div className="cc-dot" ref={dotRef} aria-hidden="true">
        <span className="cc-dot-inner" />
      </div>
    </>
  );
}
