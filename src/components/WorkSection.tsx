import {
  motionGalleryProjects,
  projectCategories,
  projects,
} from "@/src/data/projects";
import {
  getShowreel,
  withMediaAvailability,
} from "@/src/data/public-assets";
import { readMp4Duration } from "@/src/data/mp4-duration";
import { NleTimelineBreakdown } from "@/components/nle-timeline-breakdown";
import Link from "next/link";
import { MotionGallery } from "./MotionGallery";
import "./work.css";

function formatProjectCount(count: number) {
  return `${String(count).padStart(2, "0")} ${count === 1 ? "PROJECT" : "PROJECTS"}`;
}

export function WorkSection() {
  const shortFormCategory = projectCategories[0];
  const motionCategory = projectCategories[1];

  const shortFormProjects = projects
    .filter((project) => project.category === shortFormCategory)
    .sort((a, b) => a.order - b.order)
    .map((project) => ({
      ...withMediaAvailability(project),
      duration: project.videoSrc ? readMp4Duration(project.videoSrc) : undefined,
    }))
    .filter((project) => project.videoAvailable);

  const motionProjects = motionGalleryProjects
    .map((project) => ({
      ...withMediaAvailability(project),
      duration: project.videoSrc ? readMp4Duration(project.videoSrc) : undefined,
    }))
    .filter((project) => project.videoAvailable);

  return (
    <section id="work" aria-labelledby="work-title" className="work-section">
      <div className="work-container">
        <header className="work-sectionHeader">
          <div data-page-enter>
            <p className="work-eyebrow editorial-label">Project index</p>
            <h1 id="work-title" className="work-title">
              Work in <em>motion.</em>
            </h1>
          </div>
          <nav
            className="work-index"
            aria-label="Jump to work category"
            data-page-enter
          >
            <Link href="#showreel" data-magnetic="">
              Showreel <span aria-hidden="true">↓</span>
            </Link>
            {shortFormProjects.length > 0 && (
              <Link href="#category-0" data-magnetic="">
                {shortFormCategory} <span aria-hidden="true">↓</span>
              </Link>
            )}
            {motionProjects.length > 0 && (
              <Link href="#category-1" data-magnetic="">
                {motionCategory} <span aria-hidden="true">↓</span>
              </Link>
            )}
            <Link href="#timeline-breakdown" data-magnetic="">
              Timeline Breakdown <span aria-hidden="true">↓</span>
            </Link>
          </nav>
        </header>
        <div className="work-categories">
          <MotionGallery
            showreel={getShowreel()}
            projects={[]}
            variant="showreel"
          />
          {shortFormProjects.length > 0 && (
            <section className="short-form" aria-labelledby="category-0">
              <header className="work-categoryHeader">
                <span className="work-categoryIndex" aria-hidden="true">
                  01
                </span>
                <h2 id="category-0">{shortFormCategory}</h2>
                <span className="work-categoryCount">
                  {formatProjectCount(shortFormProjects.length)}
                </span>
              </header>
              <MotionGallery projects={shortFormProjects} variant="short-form" />
            </section>
          )}
          {motionProjects.length > 0 && (
            <section className="motion-projects" aria-labelledby="category-1">
              <header className="work-categoryHeader">
                <span className="work-categoryIndex" aria-hidden="true">
                  02
                </span>
                <h2 id="category-1">{motionCategory}</h2>
                <span className="work-categoryCount">
                  {formatProjectCount(motionProjects.length)}
                </span>
              </header>
              <MotionGallery projects={motionProjects} variant="motion" />
            </section>
          )}
          <NleTimelineBreakdown />
        </div>
      </div>
    </section>
  );
}
