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

  return (
    <figure className="grading-frame" data-scroll-reveal>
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
        rawCrop={active.rawCrop}
        ariaLabel={`Compare ${active.title} before and after color grading`}
      />
      <figcaption className="grading-meta">
        <span className="grading-meta-title">
          {activeNumber} / {active.title}
        </span>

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
