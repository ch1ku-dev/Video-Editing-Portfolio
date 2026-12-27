"use client";

import Image from "next/image";
import { ChevronsLeftRight } from "lucide-react";
import {
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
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
  beforeLabel = "BEFORE",
  afterLabel = "AFTER",
  initialPosition = 50,
  aspectRatio = "16 / 9",
  rawCrop,
  ariaLabel = "Compare before and after color grading",
  sizes = "(max-width: 1440px) 100vw, 1360px",
  className,
}: BeforeAfterSliderProps) {
  const start = clampPosition(initialPosition);
  const [position, setPosition] = useState(start);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const positionRef = useRef(start);

  const applyPosition = useCallback((next: number) => {
    const clamped = clampPosition(next);
    positionRef.current = clamped;
    containerRef.current?.style.setProperty("--split", `${clamped}%`);
    setPosition(clamped);
  }, []);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = ((clientX - rect.left) / rect.width) * 100;
      applyPosition(ratio);
    },
    [applyPosition],
  );

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (activePointerId.current !== null) return;
    activePointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    updateFromClientX(event.clientX);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    activePointerId.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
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
    applyPosition(next);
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
        {rawCrop ? (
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

      <div className="ba-layer ba-layer-graded">
        <Image
          src={gradedSrc}
          alt={gradedAlt}
          fill
          sizes={sizes}
          className="ba-image"
          draggable={false}
        />
      </div>

      <span
        className="ba-label ba-label-before"
        data-hidden={position < 14 ? "true" : undefined}
        aria-hidden="true"
      >
        {beforeLabel}
      </span>
      <span
        className="ba-label ba-label-after"
        data-hidden={position > 86 ? "true" : undefined}
        aria-hidden="true"
      >
        {afterLabel}
      </span>

      <div className="ba-divider" aria-hidden="true" />

      <div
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
        <ChevronsLeftRight size={16} strokeWidth={1.75} aria-hidden="true" />
      </div>
    </div>
  );
}
