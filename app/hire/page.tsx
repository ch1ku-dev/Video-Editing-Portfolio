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

export default function HirePage() {
  return (
    <div className="hire-stage">
      <PageMotion className="hire-split-shell">
        <div className="hire-split-grid">
          <aside className="hire-card hire-card-left" data-page-enter>
            <span className="hire-status-pill">
              <span className="hire-status-dot" aria-hidden="true" />
              Available for new projects
            </span>

            <h1 className="hire-display-title">
              Let&apos;s work <em>together.</em>
            </h1>

            <p className="hire-lead">
              Available for high-retention edits, 2.5D documentary storytelling,
              and clean UI motion. Share your project details and raw footage
              link to get started.
            </p>

            <HireDirectContact />
          </aside>

          <section
            className="hire-card hire-card-right"
            aria-label="Project inquiry form"
            data-page-enter
          >
            <HireForm />
          </section>
        </div>
      </PageMotion>
    </div>
  );
}
