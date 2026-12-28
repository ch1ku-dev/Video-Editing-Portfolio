"use client";

import { Play } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { SHOWREEL_CONFIG } from "@/src/data/media";
import { ShowreelLightbox } from "./showreel-lightbox";
import "./hero-showreel-stage.css";

const finePointerQuery =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function HeroShowreelStage() {
  const stageRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hovering, setHovering] = useState(false);

  const springRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tx: 0,
    ty: 0,
    active: false,
    rafId: 0,
    lastTime: 0,
  });

  // Pause background loop when lightbox is open, tab is hidden, or reduced motion is preferred.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncPlayback = () => {
      if (lightboxOpen || document.hidden || reducedMotion.matches) {
        video.pause();
      } else {
        void video.play().catch(() => {
          // Poster remains visible if autoplay is restricted.
        });
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry.isIntersecting) {
          video.pause();
        } else {
          syncPlayback();
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(video);
    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    reducedMotion.addEventListener("change", syncPlayback);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      reducedMotion.removeEventListener("change", syncPlayback);
    };
  }, [lightboxOpen]);

  const ensureSpringRunning = useCallback(() => {
    const s = springRef.current;
    if (s.rafId) return;

    const stepSpring = (now: number) => {
      const state = springRef.current;
      const pill = pillRef.current;
      if (!pill) {
        state.rafId = 0;
        return;
      }

      const dt = state.lastTime
        ? Math.min((now - state.lastTime) / 1000, 0.05)
        : 1 / 60;
      state.lastTime = now;

      // Tactile spring-damped inertia following the pointer.
      const stiffness = 180;
      const damping = 20;
      const ax = (state.tx - state.x) * stiffness - state.vx * damping;
      const ay = (state.ty - state.y) * stiffness - state.vy * damping;
      state.vx += ax * dt;
      state.vy += ay * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;

      pill.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0) translate(-50%, -50%)`;

      const settled =
        Math.hypot(state.tx - state.x, state.ty - state.y) < 0.35 &&
        Math.hypot(state.vx, state.vy) < 0.5;

      if (state.active || !settled) {
        state.rafId = window.requestAnimationFrame(stepSpring);
      } else {
        state.rafId = 0;
        state.lastTime = 0;
      }
    };

    s.lastTime = 0;
    s.rafId = window.requestAnimationFrame(stepSpring);
  }, []);

  useEffect(() => {
    const s = springRef.current;
    return () => {
      if (s.rafId) {
        window.cancelAnimationFrame(s.rafId);
        s.rafId = 0;
      }
    };
  }, []);

  const handlePointerEnter = (event: PointerEvent<HTMLButtonElement>) => {
    if (
      event.pointerType !== "mouse" ||
      !window.matchMedia(finePointerQuery).matches
    ) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const s = springRef.current;
    s.x = s.tx = px;
    s.y = s.ty = py;
    s.vx = s.vy = 0;
    s.active = true;
    setHovering(true);
    if (pillRef.current) {
      pillRef.current.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "mouse" || !springRef.current.active) return;
    const rect = event.currentTarget.getBoundingClientRect();
    springRef.current.tx = event.clientX - rect.left;
    springRef.current.ty = event.clientY - rect.top;
    ensureSpringRunning();
  };

  const handlePointerLeave = () => {
    springRef.current.active = false;
    setHovering(false);
  };

  const handleOpen = () => {
    springRef.current.active = false;
    setHovering(false);
    setLightboxOpen(true);
  };

  const handleClose = useCallback(() => {
    setLightboxOpen(false);
    // Restore keyboard focus cleanly to the stage trigger button.
    window.requestAnimationFrame(() => {
      stageRef.current?.focus({ preventScroll: true });
    });
  }, []);

  return (
    <>
      <button
        ref={stageRef}
        type="button"
        className="showreel-stage"
        data-custom-cursor-suppress=""
        data-hovering={hovering ? "true" : undefined}
        aria-label={`Play ${SHOWREEL_CONFIG.title} with sound`}
        aria-haspopup="dialog"
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onClick={handleOpen}
      >
        <video
          ref={videoRef}
          className="showreel-stage-video"
          src={SHOWREEL_CONFIG.src}
          poster={SHOWREEL_CONFIG.posterSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />

        <span className="showreel-stage-scrim" aria-hidden="true" />

        {/* Magnetic frosted porcelain-glass pill following pointer on desktop hover */}
        <span
          ref={pillRef}
          className="showreel-magnetic-pill"
          data-visible={hovering ? "true" : undefined}
          aria-hidden="true"
        >
          <span className="showreel-magnetic-pill-inner">
            <span className="showreel-magnetic-badge">
              <Play size={11} fill="currentColor" strokeWidth={0} />
            </span>
            <span className="showreel-magnetic-label">Play with sound</span>
          </span>
        </span>

        {/* Touch / mobile fallback indicator (hidden via display:none on fine-pointer desktop) */}
        <span className="showreel-touch-pill" aria-hidden="true">
          <span className="showreel-touch-badge">
            <Play size={10} fill="currentColor" strokeWidth={0} />
          </span>
          <span>Play Reel</span>
        </span>
      </button>

      <ShowreelLightbox
        src={SHOWREEL_CONFIG.src}
        posterSrc={SHOWREEL_CONFIG.posterSrc}
        title={SHOWREEL_CONFIG.title}
        open={lightboxOpen}
        onClose={handleClose}
      />
    </>
  );
}
