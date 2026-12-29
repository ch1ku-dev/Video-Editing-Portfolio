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
import { VideoPlayer } from "./VideoPlayer";
import { formatTime } from "./work-media";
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

  const flagshipProject = motionProjects.find((project) => project.featured);
  const remainingMotionProjects = flagshipProject
    ? motionProjects.filter((project) => project.id !== flagshipProject.id)
    : motionProjects;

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
            {motionProjects.length > 0 && (
              <Link href="#category-1" data-magnetic="">
                Motion &amp; Documentary <span aria-hidden="true">↓</span>
              </Link>
            )}
            <Link href="#showreel" data-magnetic="">
              Showreel <span aria-hidden="true">↓</span>
            </Link>
            {shortFormProjects.length > 0 && (
              <Link href="#category-0" data-magnetic="">
                {shortFormCategory} <span aria-hidden="true">↓</span>
              </Link>
            )}
            <Link href="#timeline-breakdown" data-magnetic="">
              Timeline Breakdown <span aria-hidden="true">↓</span>
            </Link>
          </nav>
        </header>
        <div className="work-categories">
          {motionProjects.length > 0 && (
            <section className="motion-projects" aria-labelledby="category-1">
              <header className="work-categoryHeader">
                <span className="work-categoryIndex" aria-hidden="true">
                  01
                </span>
                <h2 id="category-1">{motionCategory} / Documentary</h2>
                <span className="work-categoryCount">
                  {formatProjectCount(motionProjects.length)}
                </span>
              </header>

              {flagshipProject && flagshipProject.videoSrc && (
                <article
                  id={flagshipProject.id}
                  className="flagship-showcase"
                  aria-labelledby={`${flagshipProject.id}-title`}
                  data-scroll-reveal
                >
                  <div className="flagship-media aspect-video">
                    <VideoPlayer
                      title={flagshipProject.title}
                      videoSrc={
                        flagshipProject.posterAvailable
                          ? flagshipProject.videoSrc
                          : `${flagshipProject.videoSrc}#t=0.5`
                      }
                      posterSrc={
                        flagshipProject.posterAvailable
                          ? flagshipProject.posterSrc
                          : undefined
                      }
                      videoAvailable={flagshipProject.videoAvailable}
                      autoPlay={false}
                    />
                  </div>
                  <div className="flagship-meta">
                    <div className="flagship-eyebrow-row">
                      <span className="flagship-badge">FEATURED · FLAGSHIP</span>
                      <span className="flagship-category">
                        {flagshipProject.type}
                      </span>
                    </div>
                    <h3
                      id={`${flagshipProject.id}-title`}
                      className="flagship-title"
                    >
                      {flagshipProject.title}
                    </h3>
                    <p className="flagship-description">
                      {flagshipProject.description}
                    </p>
                    <div className="flagship-footer">
                      {flagshipProject.software &&
                        flagshipProject.software.length > 0 && (
                          <p className="flagship-tools" aria-label="Tools used">
                            {flagshipProject.software.join(" · ")}
                          </p>
                        )}
                      {flagshipProject.duration !== undefined && (
                        <p className="flagship-duration">
                          {formatTime(flagshipProject.duration)} · 16:9
                        </p>
                      )}
                      <Link
                        href="#timeline-breakdown"
                        className="flagship-timeline-link"
                        data-magnetic=""
                      >
                        Inspect Timeline Layers <span aria-hidden="true">↓</span>
                      </Link>
                    </div>
                  </div>
                </article>
              )}

              {remainingMotionProjects.length > 0 && (
                <MotionGallery
                  projects={remainingMotionProjects}
                  variant="motion"
                />
              )}
            </section>
          )}
          <MotionGallery
            showreel={getShowreel()}
            projects={[]}
            variant="showreel"
          />
          {shortFormProjects.length > 0 && (
            <section className="short-form" aria-labelledby="category-0">
              <header className="work-categoryHeader">
                <span className="work-categoryIndex" aria-hidden="true">
                  02
                </span>
                <h2 id="category-0">{shortFormCategory}</h2>
                <span className="work-categoryCount">
                  {formatProjectCount(shortFormProjects.length)}
                </span>
              </header>
              <MotionGallery projects={shortFormProjects} variant="short-form" />
            </section>
          )}
          <NleTimelineBreakdown />
        </div>
      </div>
    </section>
  );
}
