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
      <PageMotion className="hire-shell">
        <div className="hire-arch-grid">
          <span className="hire-reg-tick hire-reg-tl" aria-hidden="true" />
          <span className="hire-reg-tick hire-reg-tc" aria-hidden="true" />
          <span className="hire-reg-tick hire-reg-tr" aria-hidden="true" />

          <aside className="hire-col hire-col-left" data-page-enter>
            <p className="hire-status-line">
              <span className="hire-status-dot" aria-hidden="true" />
              Open for projects · Worldwide remote
            </p>

            <h1 className="hire-display-title">
              Tell me about
              <br />
              the <em>cut.</em>
            </h1>

            <p className="hire-lead">
              High-retention edits, 2.5D documentary storytelling, and crisp UI
              motion. First cut delivered in 48–72 hours.
            </p>

            <HireDirectContact />
          </aside>

          <section
            className="hire-col hire-col-right"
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
