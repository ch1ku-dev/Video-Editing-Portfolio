import type { Metadata } from "next";
import { HireDirectContact } from "@/components/hire-direct-contact";
import { HireForm } from "@/components/hire-form";
import { PageMotion } from "@/components/page-motion";
import "@/components/hire-brief.css";

export const metadata: Metadata = {
  title: "Hire Me",
  description:
    "Get in touch with Soumen Mandal about video editing and motion design projects.",
};

const STUDIO_PIPELINE = [
  {
    step: "01 · Brief & Footage",
    detail: "Share Drive/Frame.io link & reference vibe",
  },
  {
    step: "02 · First Cut (48–72h)",
    detail: "Pacing, motion, SFX & grade pass",
  },
  {
    step: "03 · Revisions & Master",
    detail: "Frame-accurate tweaks & final export",
  },
] as const;

export default function HirePage() {
  return (
    <div className="hire-stage">
      <PageMotion className="hire-split-shell">
        <div className="hire-split-grid">
          {/* Left Card: Editorial Positioning, 3-Step Pipeline & Direct Contact */}
          <aside className="hire-card hire-card-left" data-page-enter>
            <span className="hire-tick hire-tick-tl" aria-hidden="true" />
            <span className="hire-tick hire-tick-tr" aria-hidden="true" />
            <span className="hire-tick hire-tick-bl" aria-hidden="true" />
            <span className="hire-tick hire-tick-br" aria-hidden="true" />

            <span className="hire-status-pill">
              <span className="hire-status-dot" aria-hidden="true" />
              Available for new projects
            </span>

            <p className="hire-eyebrow">Project Inquiries · Direct Booking</p>

            <h1 className="hire-display-title">
              Let&apos;s work <em>together.</em>
            </h1>

            <p className="hire-lead">
              Need high-retention edits, 2.5D documentary storytelling, or crisp
              UI motion? Pick your scope on the right or send your raw footage
              link directly.
            </p>

            <ol className="hire-pipeline" aria-label="Studio workflow">
              {STUDIO_PIPELINE.map((item) => (
                <li key={item.step} className="hire-step">
                  <span className="hire-step-head">{item.step}</span>
                  <span className="hire-step-desc">{item.detail}</span>
                </li>
              ))}
            </ol>

            <HireDirectContact />
          </aside>

          {/* Right Card: Interactive Project Brief Builder */}
          <section
            className="hire-card hire-card-right"
            aria-label="Interactive project brief builder"
            data-page-enter
          >
            <span className="hire-tick hire-tick-tl" aria-hidden="true" />
            <span className="hire-tick hire-tick-tr" aria-hidden="true" />
            <span className="hire-tick hire-tick-bl" aria-hidden="true" />
            <span className="hire-tick hire-tick-br" aria-hidden="true" />

            <HireForm />
          </section>
        </div>
      </PageMotion>
    </div>
  );
}
