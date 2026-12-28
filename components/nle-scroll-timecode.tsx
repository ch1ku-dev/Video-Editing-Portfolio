"use client";

import { useEffect, useRef } from "react";
import { formatTimecode, NLE_FPS } from "@/src/data/media";
import "./nle-scroll-timecode.css";

/**
 * Total synthetic timeline duration mapped across full page scroll (seconds).
 * At 24fps, 60s = 1,440 frames, so every small scroll step cleanly ticks frames.
 */
const TIMELINE_DURATION_SECONDS = 60;

export function NlePlayheadMarker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const marker = markerRef.current;
    if (!track || !marker) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const travel = Math.max(track.clientWidth - 2, 0);
      marker.style.transform = `translate3d(${(progress * travel).toFixed(2)}px, 0, 0)`;
    };

    const onScroll = () => {
      if (reducedMotion.matches) {
        update();
        return;
      }
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={trackRef} className="nle-playhead-track" aria-hidden="true">
      <span ref={markerRef} className="nle-playhead-marker" />
    </div>
  );
}

export function NleScrollTimecode() {
  const codeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const code = codeRef.current;
    if (!code) return;

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const seconds = progress * TIMELINE_DURATION_SECONDS;
      code.textContent = formatTimecode(seconds, NLE_FPS);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="nle-timecode"
      aria-label="Scroll timeline timecode at 24 frames per second"
    >
      <span className="nle-timecode-label" aria-hidden="true">
        TC
      </span>
      <span ref={codeRef} className="nle-timecode-value">
        00:00:00:00
      </span>
    </div>
  );
}
