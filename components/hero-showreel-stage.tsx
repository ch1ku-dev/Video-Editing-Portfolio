"use client";

import { Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SHOWREEL_CONFIG } from "@/src/data/media";
import { ShowreelLightbox } from "./showreel-lightbox";
import "./hero-showreel-stage.css";

export function HeroShowreelStage() {
  const stageRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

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

  const handleClose = useCallback(() => {
    setLightboxOpen(false);
    window.requestAnimationFrame(() => {
      stageRef.current?.focus({ preventScroll: true });
    });
  }, []);

  return (
    <>
      <div className="showreel-stage-wrap">
        <p className="showreel-stage-eyebrow">SHOWREEL — IN PROGRESS</p>
        <button
          ref={stageRef}
          type="button"
          className="showreel-stage"
          data-cursor="play"
          aria-label={`Play ${SHOWREEL_CONFIG.title} with sound`}
          aria-haspopup="dialog"
          onClick={() => setLightboxOpen(true)}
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

          {/* Calm stationary frosted pill (reveals cleanly on hover/focus with zero magnetic drift) */}
          <span className="showreel-stage-pill" aria-hidden="true">
            <span className="showreel-stage-pill-inner">
              <span className="showreel-stage-badge">
                <Play size={11} fill="currentColor" strokeWidth={0} />
              </span>
              <span className="showreel-stage-label">Play with sound</span>
            </span>
          </span>
        </button>
        <p className="showreel-stage-status">
          Currently editing the full showreel — dropping soon.
        </p>
      </div>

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
