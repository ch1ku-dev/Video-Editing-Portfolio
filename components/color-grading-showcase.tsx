import { BeforeAfterSlider } from "./before-after-slider";
import { PageMotion } from "./page-motion";
import {
  colorGradeComparisons,
  type ColorGradeComparison,
} from "@/src/data/color-grades";
import { hasPublicAsset } from "@/src/data/public-assets";
import "./color-grading-showcase.css";

export function ColorGradingShowcase({
  comparisons = colorGradeComparisons,
}: {
  comparisons?: ColorGradeComparison[];
}) {
  const available = comparisons.filter(
    (item) => hasPublicAsset(item.rawSrc) && hasPublicAsset(item.gradedSrc),
  );
  if (!available.length) return null;

  return (
    <section
      id="color-grading"
      className="grading-showcase"
      aria-labelledby="color-grading-title"
    >
      <PageMotion className="grading-inner">
        <header className="grading-header">
          <div>
            <p className="editorial-label grading-eyebrow" data-scroll-reveal>
              Color Grading
            </p>
            <h2
              id="color-grading-title"
              className="grading-title"
              data-scroll-reveal
            >
              Raw to <em>grade.</em>
            </h2>
            <p className="grading-description" data-scroll-reveal>
              Drag across the frame to compare ungraded camera footage with the
              final color pass.
            </p>
          </div>
          <p className="grading-hint" data-scroll-reveal>
            Drag or use arrow keys
          </p>
        </header>

        <div className="grading-list">
          {available.map((item, index) => (
            <figure
              key={item.id}
              className="grading-frame"
              data-scroll-reveal
            >
              <BeforeAfterSlider
                rawSrc={item.rawSrc}
                gradedSrc={item.gradedSrc}
                rawAlt={item.rawAlt}
                gradedAlt={item.gradedAlt}
                beforeLabel={item.beforeLabel}
                afterLabel={item.afterLabel}
                aspectRatio={item.aspectRatio}
                rawCrop={item.rawCrop}
                ariaLabel={`Compare ${item.title} before and after color grading`}
              />
              <figcaption className="grading-meta">
                <span className="grading-meta-title">
                  {String(index + 1).padStart(2, "0")} / {item.title}
                </span>
                <span>{item.caption ?? "Before / After Grade"}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </PageMotion>
    </section>
  );
}
