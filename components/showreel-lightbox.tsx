"use client";

import {
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { formatTimecode, NLE_FPS } from "@/src/data/media";
import { setGalleryPlaying } from "@/src/components/work-media";
import "./showreel-lightbox.css";

interface ShowreelLightboxProps {
  src: string;
  posterSrc?: string;
  title: string;
  open: boolean;
  onClose: () => void;
}

export function ShowreelLightbox({
  src,
  posterSrc,
  title,
  open,
  onClose,
}: ShowreelLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLInputElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const currentTimeRef = useRef<HTMLOutputElement>(null);
  const totalTimeRef = useRef<HTMLSpanElement>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const titleId = useId();

  const syncTimelineDOM = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;

    if (progressRef.current) {
      progressRef.current.value = String(cur);
      progressRef.current.setAttribute(
        "aria-valuetext",
        `${formatTimecode(cur, NLE_FPS)} of ${formatTimecode(dur, NLE_FPS)}`,
      );
    }
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${pct / 100})`;
    }
    if (currentTimeRef.current) {
      currentTimeRef.current.textContent = formatTimecode(cur, NLE_FPS);
    }
    if (totalTimeRef.current) {
      totalTimeRef.current.textContent = formatTimecode(dur, NLE_FPS);
    }
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const video = videoRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      setGalleryPlaying(true);
      if (video) {
        video.currentTime = 0;
        video.muted = false;
        setMuted(false);
        setAudioBlocked(false);
        void video.play().catch(() => {
          // If unmuted autoplay is blocked, let user trigger playback with sound.
          setPlaying(false);
          setAudioBlocked(true);
        });
      }
    } else if (dialog.open) {
      video?.pause();
      dialog.close();
      setGalleryPlaying(false);
    }

    return () => {
      if (dialog.open) {
        video?.pause();
        dialog.close();
      }
      setGalleryPlaying(false);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !playing) return;
    let rafId = 0;
    const tick = () => {
      syncTimelineDOM();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, playing, syncTimelineDOM]);

  useEffect(() => {
    if (!open) return;
    const onFullscreenChange = () => {
      setFullscreen(document.fullscreenElement === panelRef.current);
    };
    const onVisibilityChange = () => {
      if (document.hidden) videoRef.current?.pause();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [open]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setAudioBlocked(false);
    if (video.paused) {
      void video.play().catch(() => {
        setPlaying(false);
      });
    } else {
      video.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) setAudioBlocked(false);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const panel = panelRef.current;
    if (!panel) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.fullscreenEnabled) {
        await panel.requestFullscreen();
      } else {
        const video = videoRef.current as
          | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
          | null;
        video?.webkitEnterFullscreen?.();
      }
    } catch {
      // Ignore fullscreen rejections silently.
    }
  }, []);

  const seekTo = useCallback(
    (time: number) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      video.currentTime = Math.min(video.duration, Math.max(0, time));
      syncTimelineDOM();
    },
    [syncTimelineDOM],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === " " || event.key.toLowerCase() === "k") {
        event.preventDefault();
        togglePlay();
      } else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        toggleMute();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFullscreen();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        seekTo((videoRef.current?.currentTime ?? 0) - 2);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        seekTo((videoRef.current?.currentTime ?? 0) + 2);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, seekTo, toggleFullscreen, toggleMute, togglePlay]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      dialogRef.current?.close();
    }
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className="showreel-lightbox"
      aria-labelledby={titleId}
      onClick={handleBackdropClick}
      onClose={() => {
        videoRef.current?.pause();
        setGalleryPlaying(false);
        onClose();
      }}
    >
      <div className="showreel-lightbox-panel" ref={panelRef}>
        <header className="showreel-lightbox-header">
          <div className="showreel-lightbox-title-group">
            <span className="showreel-lightbox-dot" aria-hidden="true" />
            <h2 id={titleId}>{title}</h2>
            <span className="showreel-lightbox-spec">24 FPS · AUDIO</span>
          </div>
          <button
            type="button"
            className="showreel-lightbox-close"
            aria-label="Close showreel modal"
            onClick={() => dialogRef.current?.close()}
            autoFocus
          >
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>

        <div className="showreel-lightbox-viewport" onClick={togglePlay}>
          <video
            ref={videoRef}
            className="showreel-lightbox-video"
            src={src}
            poster={posterSrc}
            playsInline
            loop
            preload="auto"
            muted={muted}
            onLoadedMetadata={() => {
              const video = videoRef.current;
              if (!video) return;
              const dur = Number.isFinite(video.duration) ? video.duration : 0;
              setDuration(dur);
              syncTimelineDOM();
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={syncTimelineDOM}
            onSeeked={syncTimelineDOM}
            onVolumeChange={() => {
              if (videoRef.current) setMuted(videoRef.current.muted);
            }}
          />

          {(!playing || audioBlocked) && (
            <div className="showreel-lightbox-play-overlay" aria-hidden="true">
              <span className="showreel-lightbox-big-play">
                <Play size={26} fill="currentColor" strokeWidth={0} />
              </span>
              {audioBlocked && (
                <span className="showreel-lightbox-hint">
                  Click to play with sound
                </span>
              )}
            </div>
          )}
        </div>

        <div className="showreel-lightbox-controls">
          <button
            type="button"
            className="showreel-lightbox-btn"
            aria-label={playing ? `Pause ${title}` : `Play ${title}`}
            onClick={togglePlay}
          >
            {playing ? (
              <Pause size={16} fill="currentColor" strokeWidth={0} />
            ) : (
              <Play size={16} fill="currentColor" strokeWidth={0} />
            )}
          </button>

          <div className="showreel-lightbox-scrubber">
            <div className="showreel-lightbox-track" aria-hidden="true">
              <div className="showreel-lightbox-fill" ref={fillRef} />
            </div>
            <input
              ref={progressRef}
              type="range"
              min="0"
              max={duration || 1}
              step="0.01"
              defaultValue="0"
              disabled={!duration}
              aria-label={`Scrub ${title} timeline`}
              onChange={(event) => seekTo(Number(event.target.value))}
            />
          </div>

          <div className="showreel-lightbox-timecode" aria-live="off">
            <output ref={currentTimeRef}>00:00:00:00</output>
            <span className="showreel-lightbox-sep" aria-hidden="true">
              /
            </span>
            <span ref={totalTimeRef}>{formatTimecode(duration, NLE_FPS)}</span>
          </div>

          <button
            type="button"
            className="showreel-lightbox-btn"
            aria-label={muted ? "Unmute audio" : "Mute audio"}
            aria-pressed={!muted}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            type="button"
            className="showreel-lightbox-btn"
            aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>
    </dialog>
  );
}
