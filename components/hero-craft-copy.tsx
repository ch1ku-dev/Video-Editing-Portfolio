"use client";

import { useRef, type PointerEvent } from "react";
import "./hero-craft-copy.css";

const PACING_LETTERS = Array.from("pacing");

export function HeroCraftCopy() {
  const hookRef = useRef<HTMLSpanElement>(null);

  const handleHookMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = hookRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const dx = ((event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1)) * 7;
    const dy = ((event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1)) * 5;
    node.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  };

  const handleHookLeave = () => {
    const node = hookRef.current;
    if (!node) return;
    node.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <p className="studio-hero-description" data-page-enter>
      I edit short-form videos and motion graphics that hold attention —{" "}
      <span
        ref={hookRef}
        className="craft-word craft-hooks"
        tabIndex={0}
        onPointerMove={handleHookMove}
        onPointerLeave={handleHookLeave}
        onPointerCancel={handleHookLeave}
      >
        hooks
      </span>
      ,{" "}
      <span className="craft-word craft-pacing" tabIndex={0}>
        {PACING_LETTERS.map((char, index) => {
          const offset = (index - (PACING_LETTERS.length - 1) / 2) * 1.45;
          return (
            <span
              key={`${char}-${index}`}
              className="craft-pacing-char"
              style={{ ["--char-shift" as string]: `${offset.toFixed(2)}px` }}
            >
              {char}
            </span>
          );
        })}
      </span>
      ,{" "}
      <span className="craft-word craft-captions" tabIndex={0}>
        <span className="craft-captions-text">captions</span>
        <span className="craft-captions-bar" aria-hidden="true" />
      </span>{" "}
      and{" "}
      <span className="craft-word craft-sound" tabIndex={0}>
        <span>sound design</span>
        <span className="craft-eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      </span>
      , done for you.
    </p>
  );
}
