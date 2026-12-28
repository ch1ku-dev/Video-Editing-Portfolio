"use client";

import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { formatTimecode } from "@/src/data/media";
import { useSfx } from "./sfx-provider";
import "./nle-timeline-breakdown.css";

type TrackId = "V3" | "V2" | "V1" | "A1";

const FINAL_SRC = "/videos/short-03.mp4";
const RAW_SRC = "/videos/short-03-raw.mp4";
const TIMELINE_FPS = 30;
const DEFAULT_DURATION = 25.59;

const CUT_MARKERS = [
  { id: "hook", time: 1, label: "00:01 Hook", cue: "$30k Swoosh" },
  { id: "crt", time: 8, label: "00:08 CRT Cut", cue: "CRT GLITCH" },
  { id: "strike", time: 13, label: "00:13 Strikethrough", cue: "Bullet Slash" },
  { id: "burn", time: 15, label: "00:15 Film Burn", cue: "FILM BURN" },
  { id: "badges", time: 20, label: "00:20 UI Badges", cue: "Frosted UI" },
] as const;

// Deterministic stylized waveform heights so SSR & client match identically (zero hydration drift).
const WAVEFORM_BARS = Array.from({ length: 84 }, (_, i) => {
  const pos = i / 83;
  const sec = pos * DEFAULT_DURATION;
  const base =
    0.26 +
    Math.abs(Math.sin(i * 0.78)) * 0.34 +
    Math.abs(Math.cos(i * 1.43)) * 0.16;
  // Highlight SFX spikes at hook (1s), CRT cut (8s), slash (13s), whoosh (15s), UI pops (20s)
  const spike =
    Math.exp(-Math.pow((sec - 1.1) / 0.6, 2)) * 0.42 +
    Math.exp(-Math.pow((sec - 8.0) / 0.55, 2)) * 0.46 +
    Math.exp(-Math.pow((sec - 13.0) / 0.5, 2)) * 0.48 +
    Math.exp(-Math.pow((sec - 15.0) / 0.65, 2)) * 0.5 +
    Math.exp(-Math.pow((sec - 20.0) / 0.85, 2)) * 0.38;
  return Math.min(1, Math.max(0.18, base + spike));
});

const V3_CLIPS = [
  {
    id: "v3-hook",
    start: 0.2,
    end: 5.8,
    label: "$30k Red Swoosh",
    keyframes: [1.0, 2.2, 4.4],
  },
  {
    id: "v3-kinetic",
    start: 6.2,
    end: 12.2,
    label: "Kinetic Captions",
    keyframes: [7.0, 9.6],
  },
  {
    id: "v3-strike",
    start: 12.5,
    end: 18.2,
    label: "Strikethrough Bullets",
    keyframes: [13.0, 14.2, 16.4],
  },
  {
    id: "v3-ui",
    start: 18.6,
    end: 25.4,
    label: "Frosted UI Badges",
    keyframes: [20.0, 21.8, 23.6],
  },
] as const;

const V2_TRANSITIONS = [
  { id: "v2-crt", time: 8.0, label: "CRT GLITCH" },
  { id: "v2-burn", time: 15.0, label: "FILM BURN" },
] as const;

const AUDIO_BAR_COUNT = 22;
const RULER_TICKS = [0, 5, 10, 15, 20, 25] as const;

export function NleTimelineBreakdown() {
  const sectionRef = useRef<HTMLElement>(null);
  const finalVideoRef = useRef<HTMLVideoElement>(null);
  const rawVideoRef = useRef<HTMLVideoElement>(null);
  const laneAreaRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLOutputElement>(null);
  const eqBarsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const cueRef = useRef<HTMLSpanElement>(null);
  const { playSfx } = useSfx();

  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [soloTrack, setSoloTrack] = useState<TrackId | null>(null);
  const [activeMarker, setActiveMarker] = useState<string>("hook");
  const [pulseState, setPulseState] = useState<{ kind: "play" | "pause"; seq: number } | null>(null);

  const draggingRef = useRef(false);
  const inViewRef = useRef(false);
  const manualPauseRef = useRef(false);
  const durationRef = useRef(DEFAULT_DURATION);
  const activeMarkerRef = useRef<string>("hook");

  const pct = useCallback(
    (sec: number) => {
      const d = duration || DEFAULT_DURATION;
      return `${Math.max(0, Math.min(100, (sec / d) * 100)).toFixed(3)}%`;
    },
    [duration],
  );

  const syncPlayheadDOM = useCallback((time: number) => {
    const d = durationRef.current || DEFAULT_DURATION;
    const ratio = Math.max(0, Math.min(1, time / d));

    if (timecodeRef.current) {
      timecodeRef.current.textContent = `${formatTimecode(time, TIMELINE_FPS)} · 30 FPS`;
    }

    if (playheadRef.current && laneAreaRef.current) {
      const travel = laneAreaRef.current.clientWidth;
      playheadRef.current.style.transform = `translate3d(${(ratio * travel).toFixed(2)}px, 0, 0)`;
    }

    if (cueRef.current) {
      if (time >= 7.2 && time <= 9.2) {
        cueRef.current.textContent = "CRT GLITCH · ACTIVE";
      } else if (time >= 14.2 && time <= 16.4) {
        cueRef.current.textContent = "FILM BURN · ACTIVE";
      } else {
        cueRef.current.textContent = "REC.709 GRADE";
      }
    }

    // Highlight active timeline marker pill only when the playback window changes.
    let nextMarker = "hook";
    if (time >= 20) nextMarker = "badges";
    else if (time >= 15) nextMarker = "burn";
    else if (time >= 13) nextMarker = "strike";
    else if (time >= 8) nextMarker = "crt";
    if (activeMarkerRef.current !== nextMarker) {
      activeMarkerRef.current = nextMarker;
      setActiveMarker(nextMarker);
    }
  }, []);

  const syncRawToFinal = useCallback((force = false) => {
    const finalV = finalVideoRef.current;
    const rawV = rawVideoRef.current;
    if (!finalV || !rawV || rawV.readyState < 1) return;

    const target = Math.min(finalV.currentTime, Math.max(0, (rawV.duration || 30) - 0.05));
    if (force || Math.abs(rawV.currentTime - target) > 0.08) {
      rawV.currentTime = target;
    }
    if (!finalV.paused && rawV.paused) {
      void rawV.play().catch(() => {});
    } else if (finalV.paused && !rawV.paused) {
      rawV.pause();
    }
  }, []);

  const seekTo = useCallback(
    (time: number, markerId?: string) => {
      const finalV = finalVideoRef.current;
      const rawV = rawVideoRef.current;
      const d = durationRef.current || DEFAULT_DURATION;
      const clamped = Math.max(0, Math.min(d - 0.05, time));
      if (finalV) finalV.currentTime = clamped;
      if (rawV && rawV.readyState >= 1) rawV.currentTime = clamped;
      if (markerId) {
        activeMarkerRef.current = markerId;
        setActiveMarker(markerId);
      }
      syncPlayheadDOM(clamped);
    },
    [syncPlayheadDOM],
  );

  // Sync loop for smooth 60fps playhead, timecode, raw lock, and A1 equalizer visualizer
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      const finalV = finalVideoRef.current;
      if (finalV) {
        const cur = finalV.currentTime;
        syncPlayheadDOM(cur);
        syncRawToFinal(false);

        if (soloTrack === "A1") {
          const isMoving = !finalV.paused;
          for (let i = 0; i < AUDIO_BAR_COUNT; i++) {
            const bar = eqBarsRef.current[i];
            if (!bar) continue;
            if (!isMoving) {
              bar.style.transform = "scaleY(0.14)";
              continue;
            }
            const wave =
              0.22 +
              Math.abs(Math.sin(now * 0.008 + i * 0.55)) * 0.48 +
              Math.abs(Math.cos(now * 0.013 - i * 0.37)) * 0.28;
            bar.style.transform = `scaleY(${Math.min(1, wave).toFixed(3)})`;
          }
        }
      }

      if (playing && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (playing) {
      rafId = window.requestAnimationFrame(tick);
    } else if (soloTrack === "A1") {
      for (let i = 0; i < AUDIO_BAR_COUNT; i++) {
        const bar = eqBarsRef.current[i];
        if (bar) bar.style.transform = "scaleY(0.14)";
      }
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [playing, soloTrack, syncPlayheadDOM, syncRawToFinal]);

  // Autoplay muted when visible (unless user paused or prefers reduced motion)
  useEffect(() => {
    const section = sectionRef.current;
    const finalV = finalVideoRef.current;
    const rawV = rawVideoRef.current;
    if (!section || !finalV) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updatePlayback = () => {
      if (!inViewRef.current || document.hidden || manualPauseRef.current || reducedMotion.matches) {
        finalV.pause();
        rawV?.pause();
        return;
      }
      void finalV.play().then(() => {
        void rawV?.play().catch(() => {});
      }).catch(() => {});
    };

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? false;
        updatePlayback();
      },
      { threshold: 0.2 },
    );

    const onVisibility = () => updatePlayback();
    const onResize = () => {
      if (finalV) syncPlayheadDOM(finalV.currentTime);
    };

    io.observe(section);
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", updatePlayback);
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", updatePlayback);
      window.removeEventListener("resize", onResize);
      finalV.pause();
      rawV?.pause();
    };
  }, [syncPlayheadDOM]);

  const togglePlay = (withPulse = false) => {
    const finalV = finalVideoRef.current;
    const rawV = rawVideoRef.current;
    if (!finalV) return;

    playSfx("tick");
    if (finalV.paused) {
      manualPauseRef.current = false;
      if (withPulse) {
        setPulseState((prev) => ({ kind: "play", seq: (prev?.seq ?? 0) + 1 }));
      }
      void finalV.play().then(() => {
        syncRawToFinal(true);
        void rawV?.play().catch(() => {});
      }).catch(() => {});
    } else {
      manualPauseRef.current = true;
      if (withPulse) {
        setPulseState((prev) => ({ kind: "pause", seq: (prev?.seq ?? 0) + 1 }));
      }
      finalV.pause();
      rawV?.pause();
    }
  };

  const toggleMute = () => {
    const finalV = finalVideoRef.current;
    if (!finalV) return;
    playSfx("tick");
    const nextMuted = !finalV.muted;
    finalV.muted = nextMuted;
    setMuted(nextMuted);
  };

  const handleToggleSolo = (track: TrackId) => {
    const next = soloTrack === track ? null : track;
    playSfx(next ? "toggleOn" : "toggleOff");
    setSoloTrack(next);

    const finalV = finalVideoRef.current;
    if (next === "A1" && finalV && finalV.muted) {
      finalV.muted = false;
      setMuted(false);
    }
    syncRawToFinal(true);
  };

  const scrubFromPointer = (clientX: number) => {
    const area = laneAreaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    seekTo(ratio * (durationRef.current || DEFAULT_DURATION));
  };

  const handleLanePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubFromPointer(event.clientX);
  };

  const handleLanePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    scrubFromPointer(event.clientX);
  };

  const handleLanePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const isTrackDimmed = (track: TrackId) => soloTrack !== null && soloTrack !== track;

  return (
    <section
      ref={sectionRef}
      id="timeline-breakdown"
      className="nle-module"
      aria-labelledby="nle-breakdown-title"
    >
      <div className="nle-card">
        {/* Corner registration ticks matching footer architecture */}
        <span className="nle-tick nle-tick-tl" aria-hidden="true" />
        <span className="nle-tick nle-tick-tr" aria-hidden="true" />
        <span className="nle-tick nle-tick-bl" aria-hidden="true" />
        <span className="nle-tick nle-tick-br" aria-hidden="true" />

        {/* Header Bar */}
        <header className="nle-header">
          <div className="nle-title-group">
            <p className="nle-eyebrow">
              <span className="nle-eyebrow-rule" aria-hidden="true" />
              TIMELINE BREAKDOWN · LAYER INSPECTOR
            </p>
            <h2 id="nle-breakdown-title" className="nle-title">
              High-Retention <em>Creator Edit</em>
            </h2>
          </div>

          <div className="nle-header-right">
            {soloTrack !== null && (
              <button
                type="button"
                className="nle-reset-btn"
                onClick={() => {
                  playSfx("toggleOff");
                  setSoloTrack(null);
                }}
              >
                <RotateCcw size={12} aria-hidden="true" />
                Reset Mix
              </button>
            )}
            <output
              ref={timecodeRef}
              className="nle-timecode-pill"
              aria-label="Current sequence timecode at 30 frames per second"
            >
              00:00:00:00 · 30 FPS
            </output>
          </div>
        </header>

        {/* Main Workspace: 9:16 Dual-Video Preview + 4-Track NLE Stack */}
        <div className="nle-workspace">
          {/* Left: Zero-Flicker Dual-Video 9:16 Preview Stage */}
          <div className="nle-preview-col">
            <div className="nle-preview-shell">
              <div
                className="nle-viewport"
                data-solo={soloTrack ?? "FULL"}
                role="button"
                tabIndex={0}
                aria-label={playing ? "Pause preview video" : "Play preview video"}
                onClick={() => togglePlay(true)}
                onKeyDown={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    event.preventDefault();
                    togglePlay(true);
                  }
                }}
              >
                {/* Primary composited final edit */}
              <video
                ref={finalVideoRef}
                className="nle-video nle-video-final"
                src={FINAL_SRC}
                muted={muted}
                loop
                playsInline
                preload="metadata"
                aria-label="Final composited edit preview"
                onLoadedMetadata={(event) => {
                  const dur = event.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    durationRef.current = dur;
                    setDuration(dur);
                  }
                  syncPlayheadDOM(event.currentTarget.currentTime);
                }}
                onPlay={() => {
                  setPlaying(true);
                  syncRawToFinal(true);
                }}
                onPause={() => {
                  setPlaying(false);
                  rawVideoRef.current?.pause();
                }}
                onSeeked={() => syncRawToFinal(true)}
                onVolumeChange={() => {
                  if (finalVideoRef.current) setMuted(finalVideoRef.current.muted);
                }}
              />

              {/* Synced raw ungraded talking head layer (real footage, zero CSS fake filters) */}
              <video
                ref={rawVideoRef}
                className="nle-video nle-video-raw"
                src={RAW_SRC}
                muted
                playsInline
                preload="metadata"
                aria-hidden="true"
                onLoadedMetadata={() => syncRawToFinal(true)}
              />

              {/* Live status overlays per soloed track */}
              {soloTrack === null && (
                <span className="nle-stage-badge" aria-hidden="true">
                  FULL MIX
                </span>
              )}

              {soloTrack === "V1" && (
                <span className="nle-stage-badge nle-stage-badge-raw" aria-hidden="true">
                  RAW FOOTAGE · UNGRADED
                </span>
              )}

              {soloTrack === "V2" && (
                <div className="nle-grade-overlay" aria-hidden="true">
                  <span ref={cueRef} className="nle-stage-badge nle-stage-badge-accent">
                    REC.709 GRADE
                  </span>
                  <div className="nle-grade-cues">
                    <span>0:08 CRT GLITCH</span>
                    <span>0:15 FILM BURN</span>
                  </div>
                </div>
              )}

              {soloTrack === "V3" && (
                <div className="nle-safe-zone" aria-hidden="true">
                  <span className="nle-stage-badge nle-stage-badge-accent">
                    SAFE ZONES · CAPTIONS
                  </span>
                  <div className="nle-safe-frame">
                    <span className="nle-safe-caption-box">
                      <i />
                      <i />
                      <i />
                      <i />
                      CAPTION TRACK
                    </span>
                  </div>
                </div>
              )}

              {soloTrack === "A1" && (
                <div className="nle-audio-overlay" aria-hidden="true">
                  <span className="nle-stage-badge nle-stage-badge-accent">
                    AUDIO MIX · SFX + BED
                  </span>
                  <div className="nle-eq-visualizer">
                    {Array.from({ length: AUDIO_BAR_COUNT }, (_, i) => (
                      <span
                        key={i}
                        ref={(el) => {
                          eqBarsRef.current[i] = el;
                        }}
                        className="nle-eq-bar"
                      />
                    ))}
                  </div>
                </div>
              )}

              {pulseState && (
                <span
                  key={pulseState.seq}
                  className="nle-click-pulse"
                  aria-hidden="true"
                >
                  {pulseState.kind === "play" ? (
                    <Play size={22} fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Pause size={22} fill="currentColor" strokeWidth={0} />
                  )}
                </span>
              )}
              </div>

              <div className="nle-transport">
                <button
                  type="button"
                  className="nle-transport-btn"
                  onClick={() => togglePlay(false)}
                  aria-label={playing ? "Pause timeline playback" : "Play timeline playback"}
                >
                  {playing ? (
                    <Pause size={13} fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Play size={13} fill="currentColor" strokeWidth={0} />
                  )}
                  <span>{playing ? "Pause" : "Play"}</span>
                </button>

                <span className="nle-transport-divider" aria-hidden="true" />

                <button
                  type="button"
                  className="nle-transport-btn"
                  onClick={toggleMute}
                  aria-pressed={!muted}
                  aria-label={muted ? "Turn sound on" : "Turn sound off"}
                >
                  {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{muted ? "Sound Off" : "Sound On"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: 4-Track Interactive NLE Stack + Cut Markers */}
          <div className="nle-timeline-col">
            {/* Clickable Cut Markers */}
            <div className="nle-markers" role="group" aria-label="Jump to timeline marker">
              {CUT_MARKERS.map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  className="nle-marker-pill"
                  data-active={activeMarker === marker.id ? "true" : undefined}
                  onClick={() => {
                    playSfx("tick");
                    seekTo(marker.time, marker.id);
                  }}
                >
                  {marker.label}
                </button>
              ))}
            </div>

            {/* Track Grid */}
            <div className="nle-grid">
              {/* Header Column */}
              <div className="nle-track-headers">
                <div className="nle-ruler-spacer" aria-hidden="true">
                  TRACKS
                </div>

                {(
                  [
                    { id: "V3", name: "Captions & UI Badges" },
                    { id: "V2", name: "Color & Transitions" },
                    { id: "V1", name: "Raw Talking Head" },
                    { id: "A1", name: "SFX + Ambient Mix" },
                  ] as const
                ).map((track) => {
                  const isSolo = soloTrack === track.id;
                  return (
                    <div
                      key={track.id}
                      className="nle-track-head"
                      data-track={track.id}
                      data-dimmed={isTrackDimmed(track.id) ? "true" : undefined}
                      data-solo={isSolo ? "true" : undefined}
                    >
                      <div className="nle-track-meta">
                        <span className="nle-track-id">{track.id}</span>
                        <span className="nle-track-name">{track.name}</span>
                      </div>
                      <button
                        type="button"
                        className="nle-solo-btn"
                        aria-pressed={isSolo}
                        aria-label={`${isSolo ? "Unsolo" : "Solo"} track ${track.id}: ${track.name}`}
                        onClick={() => handleToggleSolo(track.id)}
                      >
                        S
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Scrubbable Lanes */}
              <div
                ref={laneAreaRef}
                className="nle-lanes"
                role="slider"
                tabIndex={0}
                aria-label="Timeline playhead scrubber"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={0}
                onPointerDown={handleLanePointerDown}
                onPointerMove={handleLanePointerMove}
                onPointerUp={handleLanePointerUp}
                onPointerCancel={handleLanePointerUp}
                onKeyDown={(event) => {
                  const cur = finalVideoRef.current?.currentTime ?? 0;
                  if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    seekTo(cur - 1);
                  } else if (event.key === "ArrowRight") {
                    event.preventDefault();
                    seekTo(cur + 1);
                  }
                }}
              >
                {/* Time Ruler */}
                <div className="nle-ruler" aria-hidden="true">
                  {RULER_TICKS.map((sec) => (
                    <span
                      key={sec}
                      className="nle-ruler-tick"
                      style={{ left: pct(sec) }}
                    >
                      0:{String(sec).padStart(2, "0")}
                    </span>
                  ))}
                </div>

                {/* Faint vertical time-ruler guide lines running behind all 4 tracks */}
                <div className="nle-grid-guides" aria-hidden="true">
                  {RULER_TICKS.map((sec) => (
                    <span
                      key={sec}
                      className="nle-grid-guide"
                      style={{ left: pct(sec) }}
                    />
                  ))}
                </div>

                {/* V3: Captions & UI Badges */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V3") ? "true" : undefined}
                >
                  {V3_CLIPS.map((clip) => (
                    <div
                      key={clip.id}
                      className="nle-clip nle-clip-v3"
                      style={{
                        left: pct(clip.start),
                        width: `calc(${pct(clip.end)} - ${pct(clip.start)})`,
                      }}
                    >
                      <span className="nle-kf-diamond nle-kf-edge-start" aria-hidden="true">
                        ◆
                      </span>
                      <span className="nle-clip-label">{clip.label}</span>
                      <span className="nle-kf-diamond nle-kf-edge-end" aria-hidden="true">
                        ◆
                      </span>
                      {clip.keyframes.map((kf) => {
                        const rel = ((kf - clip.start) / (clip.end - clip.start)) * 100;
                        return (
                          <span
                            key={kf}
                            className="nle-kf-diamond"
                            style={{ left: `${rel.toFixed(1)}%` }}
                            aria-hidden="true"
                          >
                            ◆
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {/* V2: Color & Transitions */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V2") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-v2" style={{ left: "0%", width: "100%" }}>
                    <span className="nle-clip-label">Rec.709 Cinematic Grade</span>
                  </div>
                  {V2_TRANSITIONS.map((tr) => (
                    <div
                      key={tr.id}
                      className="nle-transition-mark"
                      style={{ left: pct(tr.time) }}
                    >
                      <span>{tr.label}</span>
                    </div>
                  ))}
                </div>

                {/* V1: Raw Talking Head */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V1") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-v1" style={{ left: "0%", width: "100%" }}>
                    <span className="nle-clip-label">short-03-raw.mp4 · Talking Head A-Roll</span>
                  </div>
                </div>

                {/* A1: SFX + Ambient Mix */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("A1") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-a1" style={{ left: "0%", width: "100%" }}>
                    <div className="nle-waveform" aria-hidden="true">
                      {WAVEFORM_BARS.map((h, i) => (
                        <span
                          key={i}
                          className={h > 0.72 ? "nle-wave-bar nle-wave-bar-peak" : "nle-wave-bar"}
                          style={{ height: `${Math.round(h * 100)}%` }}
                        />
                      ))}
                    </div>
                    <span className="nle-wave-tag" style={{ left: pct(13) }}>
                      SLASH
                    </span>
                    <span className="nle-wave-tag" style={{ left: pct(15) }}>
                      WHOOSH
                    </span>
                    <span className="nle-wave-tag" style={{ left: pct(20) }}>
                      UI POPS
                    </span>
                  </div>
                </div>

                {/* Synchronized Playhead */}
                <div ref={playheadRef} className="nle-playhead" aria-hidden="true">
                  <span className="nle-playhead-cap" />
                </div>
              </div>
            </div>

            <p className="nle-helper-note">
              Click <strong>S</strong> on any track to inspect isolated layers — soloing{" "}
              <strong>V1</strong> toggles the real ungraded source clip in real time with zero reload.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
