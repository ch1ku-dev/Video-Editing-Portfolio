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
import "./nle-timeline-breakdown.css";

type TrackId = "V3" | "V2" | "V1" | "A1";
type SequenceId = "parle-g" | "creator-short";

interface TimelineClip {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly keyframes: readonly number[];
}

interface TimelineSequence {
  readonly id: SequenceId;
  readonly tabLabel: string;
  readonly eyebrow: string;
  readonly titlePrefix: string;
  readonly titleAccent: string;
  readonly aspect: "landscape" | "portrait";
  readonly finalSrc: string;
  readonly rawSrc?: string;
  readonly fps: number;
  readonly defaultDuration: number;
  readonly rulerTicks: readonly number[];
  readonly cutMarkers: readonly {
    readonly id: string;
    readonly time: number;
    readonly label: string;
    readonly cue: string;
  }[];
  readonly trackNames: Record<TrackId, string>;
  readonly v3Clips: readonly TimelineClip[];
  readonly v2Label: string;
  readonly v2Transitions: readonly {
    readonly id: string;
    readonly time: number;
    readonly label: string;
  }[];
  readonly v1Label: string;
  readonly v1Badge: string;
  readonly v2Badge: string;
  readonly v3Badge: string;
  readonly a1Badge: string;
  readonly waveTags: readonly { readonly time: number; readonly label: string }[];
  readonly helperNote: string;
}

const SEQUENCES: Record<SequenceId, TimelineSequence> = {
  "parle-g": {
    id: "parle-g",
    tabLabel: "Parle-G Doc",
    eyebrow: "FLAGSHIP TIMELINE BREAKDOWN · 16:9 DOCUMENTARY",
    titlePrefix: "Parle-G — ",
    titleAccent: "Not Just a Biscuit",
    aspect: "landscape",
    finalSrc: "/videos/parle-g.mp4",
    fps: 24,
    defaultDuration: 28.76,
    rulerTicks: [0, 5, 10, 15, 20, 25, 28],
    cutMarkers: [
      { id: "intro", time: 1, label: "00:01 1939 Intro", cue: "Kinetic Title" },
      { id: "parallax", time: 7, label: "00:07 2.5D Parallax", cue: "Z-DEPTH PULL" },
      { id: "factory", time: 13, label: "00:13 Vile Parle", cue: "Archival Plate" },
      { id: "stall", time: 19, label: "00:19 Tea Stall", cue: "MATCH DISSOLVE" },
      { id: "outro", time: 24, label: "00:24 Final Card", cue: "Foley Tail" },
    ],
    trackNames: {
      V3: "Kinetic Type & Paper Texture Overlay",
      V2: "2.5D Parallax Cutouts & Camera Moves",
      V1: "1939 Vile Parle & Tea Stall Base Plates",
      A1: "Narration VO, Foley SFX & BGM Ducking",
    },
    v3Clips: [
      {
        id: "pg-v3-title",
        start: 0.3,
        end: 6.4,
        label: "1939 Kinetic Title",
        keyframes: [1.0, 2.8, 5.1],
      },
      {
        id: "pg-v3-paper",
        start: 6.8,
        end: 13.4,
        label: "Paper Texture & Halftone",
        keyframes: [7.6, 10.2, 12.6],
      },
      {
        id: "pg-v3-callouts",
        start: 13.9,
        end: 21.8,
        label: "Tea Stall Type Callouts",
        keyframes: [15.4, 18.6, 20.6],
      },
      {
        id: "pg-v3-end",
        start: 22.3,
        end: 28.4,
        label: "Closing Brand Lockup",
        keyframes: [24.0, 26.8],
      },
    ],
    v2Label: "2.5D Parallax Cutouts · 3D Camera Rig",
    v2Transitions: [
      { id: "pg-tr-z", time: 7.0, label: "Z-DEPTH PULL" },
      { id: "pg-tr-match", time: 19.0, label: "MATCH DISSOLVE" },
    ],
    v1Label: "parle-g.mp4 · 1939 Vile Parle & Tea Stall Plates",
    v1Badge: "V1 · 1939 BASE PLATES",
    v2Badge: "V2 · 2.5D PARALLAX RIG",
    v3Badge: "V3 · KINETIC TYPE + PAPER GRAIN",
    a1Badge: "A1 · VO + FOLEY + BGM DUCKING",
    waveTags: [
      { time: 7.0, label: "PAPER FOLEY" },
      { time: 19.0, label: "CUP CLINK" },
      { time: 24.0, label: "BGM DUCK" },
    ],
    helperNote:
      "Click S on any track to inspect isolated documentary layers across V3, V2, V1, and A1 — or scrub the ruler directly to step frame-by-frame.",
  },
  "creator-short": {
    id: "creator-short",
    tabLabel: "Creator Short",
    eyebrow: "TIMELINE BREAKDOWN · LAYER INSPECTOR",
    titlePrefix: "High-Retention ",
    titleAccent: "Creator Edit",
    aspect: "portrait",
    finalSrc: "/videos/short-03.mp4",
    rawSrc: "/videos/short-03-raw.mp4",
    fps: 30,
    defaultDuration: 25.59,
    rulerTicks: [0, 5, 10, 15, 20, 25],
    cutMarkers: [
      { id: "hook", time: 1, label: "00:01 Hook", cue: "$30k Swoosh" },
      { id: "crt", time: 8, label: "00:08 CRT Cut", cue: "CRT GLITCH" },
      { id: "strike", time: 13, label: "00:13 Strikethrough", cue: "Bullet Slash" },
      { id: "burn", time: 15, label: "00:15 Film Burn", cue: "FILM BURN" },
      { id: "badges", time: 20, label: "00:20 UI Badges", cue: "Frosted UI" },
    ],
    trackNames: {
      V3: "Captions & UI Badges",
      V2: "Color & Transitions",
      V1: "Raw Talking Head",
      A1: "SFX + Ambient Mix",
    },
    v3Clips: [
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
    ],
    v2Label: "Rec.709 Cinematic Grade",
    v2Transitions: [
      { id: "v2-crt", time: 8.0, label: "CRT GLITCH" },
      { id: "v2-burn", time: 15.0, label: "FILM BURN" },
    ],
    v1Label: "short-03-raw.mp4 · Talking Head A-Roll",
    v1Badge: "RAW FOOTAGE · UNGRADED",
    v2Badge: "REC.709 GRADE",
    v3Badge: "SAFE ZONES · CAPTIONS",
    a1Badge: "AUDIO MIX · SFX + BED",
    waveTags: [
      { time: 13.0, label: "SLASH" },
      { time: 15.0, label: "WHOOSH" },
      { time: 20.0, label: "UI POPS" },
    ],
    helperNote:
      "Click S on any track to inspect isolated layers — soloing V1 toggles the real ungraded source clip in real time with zero reload.",
  },
};

// Deterministic stylized waveform heights so SSR & client match identically (zero hydration drift).
function buildWaveform(duration: number, spikes: readonly number[]) {
  return Array.from({ length: 84 }, (_, i) => {
    const pos = i / 83;
    const sec = pos * duration;
    const base =
      0.26 +
      Math.abs(Math.sin(i * 0.78)) * 0.34 +
      Math.abs(Math.cos(i * 1.43)) * 0.16;
    let spike = 0;
    for (const s of spikes) {
      spike += Math.exp(-Math.pow((sec - s) / 0.65, 2)) * 0.45;
    }
    return Math.min(1, Math.max(0.18, base + spike));
  });
}

const WAVEFORMS: Record<SequenceId, readonly number[]> = {
  "parle-g": buildWaveform(28.76, [1.2, 7.0, 13.2, 19.0, 24.1]),
  "creator-short": buildWaveform(25.59, [1.1, 8.0, 13.0, 15.0, 20.0]),
};

const AUDIO_BAR_COUNT = 22;

export function NleTimelineBreakdown() {
  const sectionRef = useRef<HTMLElement>(null);
  const finalVideoRef = useRef<HTMLVideoElement>(null);
  const rawVideoRef = useRef<HTMLVideoElement>(null);
  const laneAreaRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLOutputElement>(null);
  const eqBarsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const cueRef = useRef<HTMLSpanElement>(null);

  const [sequenceId, setSequenceId] = useState<SequenceId>("parle-g");
  const seq = SEQUENCES[sequenceId];
  const waveformBars = WAVEFORMS[sequenceId];

  const [duration, setDuration] = useState(seq.defaultDuration);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [soloTrack, setSoloTrack] = useState<TrackId | null>(null);
  const [activeMarker, setActiveMarker] = useState<string>(seq.cutMarkers[0].id);
  const [pulseState, setPulseState] = useState<{ kind: "play" | "pause"; seq: number } | null>(null);

  const draggingRef = useRef(false);
  const inViewRef = useRef(false);
  const manualPauseRef = useRef(true);
  const durationRef = useRef(seq.defaultDuration);
  const activeMarkerRef = useRef<string>(seq.cutMarkers[0].id);
  const seqRef = useRef<TimelineSequence>(seq);

  useEffect(() => {
    seqRef.current = seq;
  }, [seq]);

  const pct = useCallback(
    (sec: number) => {
      const d = duration || seq.defaultDuration;
      return `${Math.max(0, Math.min(100, (sec / d) * 100)).toFixed(3)}%`;
    },
    [duration, seq.defaultDuration],
  );

  const syncPlayheadDOM = useCallback((time: number) => {
    const currentSeq = seqRef.current;
    const d = durationRef.current || currentSeq.defaultDuration;
    const ratio = Math.max(0, Math.min(1, time / d));

    if (timecodeRef.current) {
      timecodeRef.current.textContent = `${formatTimecode(time, currentSeq.fps)} · ${currentSeq.fps} FPS`;
    }

    if (playheadRef.current && laneAreaRef.current) {
      const travel = laneAreaRef.current.clientWidth;
      playheadRef.current.style.transform = `translate3d(${(ratio * travel).toFixed(2)}px, 0, 0)`;
    }

    if (cueRef.current) {
      if (currentSeq.id === "parle-g") {
        if (time >= 6.4 && time <= 8.4) {
          cueRef.current.textContent = "Z-DEPTH PULL · ACTIVE";
        } else if (time >= 18.2 && time <= 20.6) {
          cueRef.current.textContent = "MATCH DISSOLVE · ACTIVE";
        } else {
          cueRef.current.textContent = currentSeq.v2Badge;
        }
      } else if (time >= 7.2 && time <= 9.2) {
        cueRef.current.textContent = "CRT GLITCH · ACTIVE";
      } else if (time >= 14.2 && time <= 16.4) {
        cueRef.current.textContent = "FILM BURN · ACTIVE";
      } else {
        cueRef.current.textContent = currentSeq.v2Badge;
      }
    }

    let nextMarker = currentSeq.cutMarkers[0].id;
    for (const marker of currentSeq.cutMarkers) {
      if (time >= marker.time) nextMarker = marker.id;
    }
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
      const d = durationRef.current || seqRef.current.defaultDuration;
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

  const switchSequence = (nextId: SequenceId) => {
    if (nextId === sequenceId) return;
    finalVideoRef.current?.pause();
    rawVideoRef.current?.pause();
    const nextSeq = SEQUENCES[nextId];
    manualPauseRef.current = true;
    durationRef.current = nextSeq.defaultDuration;
    activeMarkerRef.current = nextSeq.cutMarkers[0].id;
    setSequenceId(nextId);
    setDuration(nextSeq.defaultDuration);
    setPlaying(false);
    setSoloTrack(null);
    setActiveMarker(nextSeq.cutMarkers[0].id);
    if (timecodeRef.current) {
      timecodeRef.current.textContent = `00:00:00:00 · ${nextSeq.fps} FPS`;
    }
    if (playheadRef.current) {
      playheadRef.current.style.transform = "translate3d(0px, 0, 0)";
    }
  };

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
  }, [sequenceId, syncPlayheadDOM]);

  const togglePlay = (withPulse = false) => {
    const finalV = finalVideoRef.current;
    const rawV = rawVideoRef.current;
    if (!finalV) return;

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
    const nextMuted = !finalV.muted;
    finalV.muted = nextMuted;
    setMuted(nextMuted);
  };

  const handleToggleSolo = (track: TrackId) => {
    const next = soloTrack === track ? null : track;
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
    seekTo(ratio * (durationRef.current || seqRef.current.defaultDuration));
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
      <div className="nle-card" data-sequence={sequenceId}>
        {/* Corner registration ticks matching footer architecture */}
        <span className="nle-tick nle-tick-tl" aria-hidden="true" />
        <span className="nle-tick nle-tick-tr" aria-hidden="true" />
        <span className="nle-tick nle-tick-bl" aria-hidden="true" />
        <span className="nle-tick nle-tick-br" aria-hidden="true" />

        {/* Header Bar */}
        <header className="nle-header" data-scroll-reveal-mobile>
          <div className="nle-title-group">
            <p className="nle-eyebrow">
              <span className="nle-eyebrow-rule" aria-hidden="true" />
              {seq.eyebrow}
            </p>
            <h2 id="nle-breakdown-title" className="nle-title">
              {seq.titlePrefix}
              <em>{seq.titleAccent}</em>
            </h2>
          </div>

          <div className="nle-header-right">
            <div
              className="nle-seq-switcher"
              role="group"
              aria-label="Select timeline sequence"
            >
              {(["parle-g", "creator-short"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  className="nle-seq-btn"
                  aria-pressed={sequenceId === id}
                  onClick={() => switchSequence(id)}
                >
                  {SEQUENCES[id].tabLabel}
                </button>
              ))}
            </div>
            {soloTrack !== null && (
              <button
                type="button"
                className="nle-reset-btn"
                onClick={() => setSoloTrack(null)}
              >
                <RotateCcw size={12} aria-hidden="true" />
                Reset Mix
              </button>
            )}
            <output
              ref={timecodeRef}
              className="nle-timecode-pill"
              aria-label={`Current sequence timecode at ${seq.fps} frames per second`}
            >
              00:00:00:00 · {seq.fps} FPS
            </output>
          </div>
        </header>

        {/* Main Workspace */}
        <div
          className={
            seq.aspect === "landscape"
              ? "nle-workspace nle-workspace-landscape"
              : "nle-workspace"
          }
        >
          {/* Preview Stage */}
          <div className="nle-preview-col">
            <div className="nle-preview-shell">
              <div
                className={
                  seq.aspect === "landscape"
                    ? "nle-viewport nle-viewport-landscape"
                    : "nle-viewport"
                }
                data-solo={soloTrack ?? "FULL"}
                data-has-raw={seq.rawSrc ? "true" : "false"}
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
                <video
                  key={seq.finalSrc}
                  ref={finalVideoRef}
                  className="nle-video nle-video-final"
                  src={seq.finalSrc}
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={`${seq.titlePrefix}${seq.titleAccent} edit preview`}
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

                {seq.rawSrc && (
                  <video
                    key={seq.rawSrc}
                    ref={rawVideoRef}
                    className="nle-video nle-video-raw"
                    src={seq.rawSrc}
                    muted
                    playsInline
                    preload="metadata"
                    aria-hidden="true"
                    onLoadedMetadata={() => syncRawToFinal(true)}
                  />
                )}

                {soloTrack === null && (
                  <span className="nle-stage-badge" aria-hidden="true">
                    FULL MIX
                  </span>
                )}

                {soloTrack === "V1" && (
                  <span className="nle-stage-badge nle-stage-badge-raw" aria-hidden="true">
                    {seq.v1Badge}
                  </span>
                )}

                {soloTrack === "V2" && (
                  <div className="nle-grade-overlay" aria-hidden="true">
                    <span ref={cueRef} className="nle-stage-badge nle-stage-badge-accent">
                      {seq.v2Badge}
                    </span>
                    <div className="nle-grade-cues">
                      {seq.v2Transitions.map((tr) => (
                        <span key={tr.id}>
                          0:{String(Math.round(tr.time)).padStart(2, "0")} {tr.label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {soloTrack === "V3" && (
                  <div className="nle-safe-zone" aria-hidden="true">
                    <span className="nle-stage-badge nle-stage-badge-accent">
                      {seq.v3Badge}
                    </span>
                    <div className="nle-safe-frame">
                      <span className="nle-safe-caption-box">
                        <i />
                        <i />
                        <i />
                        <i />
                        {seq.id === "parle-g" ? "KINETIC TYPE" : "CAPTION TRACK"}
                      </span>
                    </div>
                  </div>
                )}

                {soloTrack === "A1" && (
                  <div className="nle-audio-overlay" aria-hidden="true">
                    <span className="nle-stage-badge nle-stage-badge-accent">
                      {seq.a1Badge}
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

          {/* 4-Track Interactive NLE Stack + Cut Markers */}
          <div className="nle-timeline-col">
            <div className="nle-markers" role="group" aria-label="Jump to timeline marker">
              {seq.cutMarkers.map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  className="nle-marker-pill"
                  data-active={activeMarker === marker.id ? "true" : undefined}
                  onClick={() => seekTo(marker.time, marker.id)}
                >
                  {marker.label}
                </button>
              ))}
            </div>

            <div className="nle-grid">
              <div className="nle-track-headers">
                <div className="nle-ruler-spacer" aria-hidden="true">
                  TRACKS
                </div>

                {(["V3", "V2", "V1", "A1"] as const).map((trackId) => {
                  const isSolo = soloTrack === trackId;
                  return (
                    <div
                      key={trackId}
                      className="nle-track-head"
                      data-track={trackId}
                      data-dimmed={isTrackDimmed(trackId) ? "true" : undefined}
                      data-solo={isSolo ? "true" : undefined}
                    >
                      <div className="nle-track-meta">
                        <span className="nle-track-id">{trackId}</span>
                        <span className="nle-track-name" title={seq.trackNames[trackId]}>
                          {seq.trackNames[trackId]}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="nle-solo-btn"
                        aria-pressed={isSolo}
                        aria-label={`${isSolo ? "Unsolo" : "Solo"} track ${trackId}: ${seq.trackNames[trackId]}`}
                        onClick={() => handleToggleSolo(trackId)}
                      >
                        S
                      </button>
                    </div>
                  );
                })}
              </div>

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
                <div className="nle-ruler" aria-hidden="true">
                  {seq.rulerTicks.map((sec) => (
                    <span
                      key={sec}
                      className="nle-ruler-tick"
                      style={{ left: pct(sec) }}
                    >
                      0:{String(sec).padStart(2, "0")}
                    </span>
                  ))}
                </div>

                <div className="nle-grid-guides" aria-hidden="true">
                  {seq.rulerTicks.map((sec) => (
                    <span
                      key={sec}
                      className="nle-grid-guide"
                      style={{ left: pct(sec) }}
                    />
                  ))}
                </div>

                {/* V3 */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V3") ? "true" : undefined}
                >
                  {seq.v3Clips.map((clip) => (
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

                {/* V2 */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V2") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-v2" style={{ left: "0%", width: "100%" }}>
                    <span className="nle-clip-label">{seq.v2Label}</span>
                  </div>
                  {seq.v2Transitions.map((tr) => (
                    <div
                      key={tr.id}
                      className="nle-transition-mark"
                      style={{ left: pct(tr.time) }}
                    >
                      <span>{tr.label}</span>
                    </div>
                  ))}
                </div>

                {/* V1 */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("V1") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-v1" style={{ left: "0%", width: "100%" }}>
                    <span className="nle-clip-label">{seq.v1Label}</span>
                  </div>
                </div>

                {/* A1 */}
                <div
                  className="nle-lane"
                  data-dimmed={isTrackDimmed("A1") ? "true" : undefined}
                >
                  <div className="nle-clip nle-clip-a1" style={{ left: "0%", width: "100%" }}>
                    <div className="nle-waveform" aria-hidden="true">
                      {waveformBars.map((h, i) => (
                        <span
                          key={i}
                          className={h > 0.72 ? "nle-wave-bar nle-wave-bar-peak" : "nle-wave-bar"}
                          style={{ height: `${Math.round(h * 100)}%` }}
                        />
                      ))}
                    </div>
                    {seq.waveTags.map((tag) => (
                      <span
                        key={tag.label}
                        className="nle-wave-tag"
                        style={{ left: pct(tag.time) }}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div ref={playheadRef} className="nle-playhead" aria-hidden="true">
                  <span className="nle-playhead-cap" />
                </div>
              </div>
            </div>

            <p className="nle-helper-note">{seq.helperNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
