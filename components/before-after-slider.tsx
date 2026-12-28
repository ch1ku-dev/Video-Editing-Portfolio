"use client";

import Image from "next/image";
import { ChevronsLeftRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useSfx } from "./sfx-provider";
import "./before-after-slider.css";

export interface BeforeAfterCrop {
  sourceWidth: number;
  sourceHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BeforeAfterSliderProps {
  rawSrc: string;
  gradedSrc: string;
  rawAlt: string;
  gradedAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  initialPosition?: number;
  aspectRatio?: string;
  rawCrop?: BeforeAfterCrop;
  ariaLabel?: string;
  sizes?: string;
  className?: string;
}

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;

function isVideoSrc(src: string) {
  return VIDEO_EXT_RE.test(src);
}

function clampPosition(value: number) {
  return Math.max(0, Math.min(100, value));
}

function computeCropStyle(crop: BeforeAfterCrop): CSSProperties {
  return {
    left: `${(-crop.x / crop.width) * 100}%`,
    top: `${(-crop.y / crop.height) * 100}%`,
    width: `${(crop.sourceWidth / crop.width) * 100}%`,
    height: `${(crop.sourceHeight / crop.height) * 100}%`,
  };
}

export function BeforeAfterSlider({
  rawSrc,
  gradedSrc,
  rawAlt,
  gradedAlt,
  beforeLabel = "RAW / LAYERS",
  afterLabel = "FINAL GRADE",
  initialPosition = 50,
  aspectRatio = "16 / 9",
  rawCrop,
  ariaLabel = "Compare raw layers and final graded output",
  sizes = "(max-width: 1440px) 100vw, 1360px",
  className,
}: BeforeAfterSliderProps) {
  const start = clampPosition(initialPosition);
  const [position, setPosition] = useState(start);
  const [dragging, setDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const gradedLayerRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const rawVideoRef = useRef<HTMLVideoElement>(null);
  const gradedVideoRef = useRef<HTMLVideoElement>(null);

  const activePointerId = useRef<number | null>(null);
  const positionRef = useRef(start);
  const widthRef = useRef(0);
  const rafRef = useRef(0);
  const { playSfx } = useSfx();

  const isRawVideo = isVideoSrc(rawSrc);
  const isGradedVideo = isVideoSrc(gradedSrc);

  const paintPosition = useCallback((pct: number) => {
    const px = (pct / 100) * widthRef.current;
    if (gradedLayerRef.current) {
      gradedLayerRef.current.style.clipPath = `inset(0 0 0 ${pct.toFixed(3)}%)`;
    }
    if (widthRef.current > 0) {
      if (dividerRef.current) {
        dividerRef.current.style.transform = `translate3d(${px.toFixed(2)}px, 0, 0) translateX(-0.5px)`;
      }
      if (handleRef.current) {
        handleRef.current.style.transform = `translate3d(${px.toFixed(2)}px, -50%, 0) translateX(-50%)`;
      }
    }
    containerRef.current?.style.setProperty("--split", `${pct.toFixed(3)}%`);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      widthRef.current = container.getBoundingClientRect().width;
      paintPosition(positionRef.current);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => {
      ro.disconnect();
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [paintPosition]);

  // Keep optional video layers synchronized in playback & paused under reduced motion.
  useEffect(() => {
    if (!isRawVideo && !isGradedVideo) return;
    const rawV = rawVideoRef.current;
    const gradedV = gradedVideoRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      if (document.hidden || reducedMotion.matches) {
        rawV?.pause();
        gradedV?.pause();
        return;
      }
      if (rawV && gradedV) {
        gradedV.currentTime = rawV.currentTime;
      }
      void rawV?.play().catch(() => {});
      void gradedV?.play().catch(() => {});
    };

    const onVisibility = () => sync();
    const onTimeSync = () => {
      if (rawV && gradedV && Math.abs(gradedV.currentTime - rawV.currentTime) > 0.08) {
        gradedV.currentTime = rawV.currentTime;
      }
    };

    sync();
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", onVisibility);
    rawV?.addEventListener("timeupdate", onTimeSync);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onVisibility);
      rawV?.removeEventListener("timeupdate", onTimeSync);
      rawV?.pause();
      gradedV?.pause();
    };
  }, [isRawVideo, isGradedVideo]);

  const schedulePaint = useCallback(
    (nextPct: number, syncAria = false) => {
      const clamped = clampPosition(nextPct);
      positionRef.current = clamped;
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          paintPosition(positionRef.current);
        });
      }
      if (syncAria) {
        setPosition(clamped);
      }
    },
    [paintPosition],
  );

  const updateFromClientX = useCallback(
    (clientX: number, syncAria = true) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      widthRef.current = rect.width;
      const ratio = ((clientX - rect.left) / rect.width) * 100;
      schedulePaint(ratio, syncAria);
    },
    [schedulePaint],
  );

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (activePointerId.current !== null) return;
    playSfx("tick");
    activePointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX, false);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    updateFromClientX(event.clientX, false);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    activePointerId.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
    setPosition(positionRef.current);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    let next: number | null = null;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = positionRef.current - step;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = positionRef.current + step;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
      default:
        return;
    }
    event.preventDefault();
    schedulePaint(next, true);
  };

  const rounded = Math.round(position);
  const rawSizes = rawCrop
    ? "(max-width: 1440px) 125vw, 1700px"
    : sizes;

  return (
    <div
      ref={containerRef}
      className={className ? `ba-slider ${className}` : "ba-slider"}
      style={{ aspectRatio, "--split": `${start}%` } as CSSProperties}
      data-dragging={dragging ? "true" : undefined}
      data-cursor="DRAG"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className="ba-layer ba-layer-raw">
        {isRawVideo ? (
          <video
            ref={rawVideoRef}
            src={rawSrc}
            className="ba-media-video"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={rawAlt}
          />
        ) : rawCrop ? (
          <div className="ba-raw-frame" style={computeCropStyle(rawCrop)}>
            <Image
              src={rawSrc}
              alt={rawAlt}
              fill
              sizes={rawSizes}
              className="ba-image"
              draggable={false}
            />
          </div>
        ) : (
          <Image
            src={rawSrc}
            alt={rawAlt}
            fill
            sizes={rawSizes}
            className="ba-image"
            draggable={false}
          />
        )}
      </div>

      <div ref={gradedLayerRef} className="ba-layer ba-layer-graded">
        {isGradedVideo ? (
          <video
            ref={gradedVideoRef}
            src={gradedSrc}
            className="ba-media-video"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={gradedAlt}
          />
        ) : (
          <Image
            src={gradedSrc}
            alt={gradedAlt}
            fill
            sizes={sizes}
            className="ba-image"
            draggable={false}
          />
        )}
      </div>

      <span
        className="ba-label ba-label-before"
        data-hidden={position < 16 ? "true" : undefined}
        aria-hidden="true"
      >
        {beforeLabel}
      </span>
      <span
        className="ba-label ba-label-after"
        data-hidden={position > 84 ? "true" : undefined}
        aria-hidden="true"
      >
        {afterLabel}
      </span>

      <div ref={dividerRef} className="ba-divider" aria-hidden="true" />

      <div
        ref={handleRef}
        className="ba-handle"
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        aria-valuetext={`${rounded}% ${beforeLabel.toLowerCase()}, ${100 - rounded}% ${afterLabel.toLowerCase()}`}
        onKeyDown={handleKeyDown}
      >
        <span className="ba-handle-inner">
          <ChevronsLeftRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
