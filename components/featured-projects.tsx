import Link from "next/link";
import { MotionGallery } from "@/src/components/MotionGallery";
import { colorGradeComparisons } from "@/src/data/color-grades";
import { readMp4Duration } from "@/src/data/mp4-duration";
import { homeFeaturedProjects } from "@/src/data/projects";
import { hasPublicAsset, withMediaAvailability } from "@/src/data/public-assets";
import { ColorGradingFrame } from "./color-grading-frame";
import { PageMotion } from "./page-motion";
import "./featured-projects.css";
import "./color-grading-showcase.css";

export function FeaturedProjects() {
  const featured = homeFeaturedProjects
    .map((item) => ({
      ...withMediaAvailability(item),
      duration: item.videoSrc ? readMp4Duration(item.videoSrc) : undefined,
    }))
    .filter(({ videoAvailable }) => videoAvailable)
    .slice(0, 4);

  const comparisons = colorGradeComparisons.filter(
    (item) => hasPublicAsset(item.rawSrc) && hasPublicAsset(item.gradedSrc),
  );

  if (!featured.length && !comparisons.length) return null;

  const flagship = featured.find((item) => item.featured);
  const rest = flagship
    ? featured.filter((item) => item.id !== flagship.id)
    : featured;

  return (
    <section
      id="featured-projects"
      className="featured-work"
      aria-labelledby="featured-title"
    >
      <PageMotion className="featured-inner">
        {featured.length > 0 && (
          <>
            <header className="featured-header">
              <div>
                <p className="editorial-label featured-eyebrow" data-scroll-reveal>
                  Selected Work
                </p>
                <h2
                  id="featured-title"
                  className="featured-title"
                  data-scroll-reveal
                >
                  Featured <em>projects</em>
                </h2>
                <p className="featured-description" data-scroll-reveal>
                  Hover horizontally across any frame to scrub the cut, or click
                  to play in full resolution.
                </p>
              </div>
              <div data-scroll-reveal>
                <Link className="featured-all" href="/work" data-magnetic="">
                  View all work <span aria-hidden="true">→</span>
                </Link>
              </div>
            </header>
            {flagship ? (
              <div className="featured-showcase-stack">
                <div className="featured-lead">
                  <MotionGallery projects={[flagship]} />
                </div>
                {rest.length > 0 && (
                  <div className="featured-trio">
                    <MotionGallery projects={rest} />
                  </div>
                )}
              </div>
            ) : (
              <MotionGallery projects={featured} />
            )}
          </>
        )}

        {comparisons.length > 0 && (
          <div id="color-grading" className="featured-breakdown">
            <header className="grading-header grading-header-compact">
              <div>
                <p className="editorial-label grading-eyebrow" data-scroll-reveal>
                  Edit &amp; Grade Breakdown
                </p>
                <h3 className="grading-subtitle" data-scroll-reveal>
                  Raw / Layers to <em>final grade.</em>
                </h3>
              </div>
              <p className="grading-hint" data-scroll-reveal>
                Drag or use arrow keys
              </p>
            </header>
            <ColorGradingFrame comparisons={comparisons} />
          </div>
        )}
      </PageMotion>
    </section>
  );
}
