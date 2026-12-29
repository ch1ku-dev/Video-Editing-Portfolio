"use client";

import { useState } from "react";
import { BeforeAfterSlider } from "./before-after-slider";
import type { ColorGradeComparison } from "@/src/data/color-grades";

export function ColorGradingFrame({
  comparisons,
}: {
  comparisons: ColorGradeComparison[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = comparisons[activeIndex] ?? comparisons[0];
  if (!active) return null;

  const activeNumber = String(activeIndex + 1).padStart(2, "0");
  const isPortrait = active.orientation === "portrait";

  return (
    <figure className="grading-frame" data-scroll-reveal>
      <div className="grading-stage" data-orientation={isPortrait ? "portrait" : "landscape"}>
        <BeforeAfterSlider
          key={active.id}
          rawSrc={active.rawSrc}
          gradedSrc={active.gradedSrc}
          rawAlt={active.rawAlt}
          gradedAlt={active.gradedAlt}
          beforeLabel={active.beforeLabel}
          afterLabel={active.afterLabel}
          initialPosition={50}
          aspectRatio={active.aspectRatio}
          sizes={
            isPortrait
              ? "(max-width: 640px) 100vw, 560px"
              : "(max-width: 1440px) 100vw, 1360px"
          }
          className={
            isPortrait
              ? "ba-slider-portrait aspect-[2/3] max-h-[72vh] w-auto mx-auto"
              : undefined
          }
          rawCrop={active.rawCrop}
          ariaLabel={`Compare ${active.title} before and after color grading`}
        />
      </div>
      <figcaption className="grading-meta">
        <div className="grading-meta-group">
          <span className="grading-meta-title">
            {activeNumber} / {active.title}
          </span>
          {active.caption && (
            <span className="grading-meta-caption">{active.caption}</span>
          )}
        </div>

        {comparisons.length > 1 ? (
          <div
            className="grading-switcher"
            role="group"
            aria-label="Select color grade comparison"
          >
            {comparisons.map((item, index) => {
              const num = String(index + 1).padStart(2, "0");
              const isActive = index === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="grading-switch-btn"
                  aria-pressed={isActive}
                  aria-label={`View grade ${num}: ${item.title}`}
                  onClick={() => setActiveIndex(index)}
                >
                  {num}
                </button>
              );
            })}
          </div>
        ) : (
          <span>{active.caption ?? "Before / After Grade"}</span>
        )}
      </figcaption>
    </figure>
  );
}
