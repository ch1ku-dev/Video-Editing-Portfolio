import { contact } from "@/src/data/site";
import { FooterCopyEmail } from "./footer-copy-email";
import { FooterMagneticArrow } from "./footer-magnetic-arrow";
import { FooterSocials } from "./footer-socials";
import { InteractiveKineticWordmark } from "./interactive-kinetic-wordmark";
import "./site-footer.css";

export function SiteFooter() {
  return (
    <footer id="footer" className="site-footer">
      <div className="footer-arch-frame">
        {/* Outer frame corner registration ticks */}
        <span className="footer-tick footer-tick-tl" aria-hidden="true" />
        <span className="footer-tick footer-tick-tr" aria-hidden="true" />
        <span className="footer-tick footer-tick-bl" aria-hidden="true" />
        <span className="footer-tick footer-tick-br" aria-hidden="true" />

        {/* Row 1: Primary CTA + magnetic circular arrow cell */}
        <div className="footer-top-row">
          <div className="footer-cta-cell">
            <h2 className="footer-cta-heading">
              Let&apos;s make it <em>move.</em>
            </h2>
          </div>
          <div className="footer-arrow-cell">
            <span className="footer-tick footer-tick-tl" aria-hidden="true" />
            <span className="footer-tick footer-tick-bl" aria-hidden="true" />
            <FooterMagneticArrow href="/hire" label="Start a project" />
          </div>
        </div>

        {/* Row 2: Balanced metadata & contact grid */}
        <div className="footer-meta-row">
          <div className="footer-meta-cell">
            <div>
              <p className="footer-brand-name">Soumen.</p>
              <p className="footer-brand-role">Video Editor · Motion Designer</p>
            </div>
            <div className="footer-colophon">
              <p className="footer-craft-stamp">
                <span className="footer-craft-icon" aria-hidden="true">
                  ✦
                </span>
                <span>100% Human-Edited &amp; Animated — Zero AI Slop</span>
              </p>
              <p className="footer-copyright">
                © 2026 Soumen Mandal. All rights reserved.
              </p>
            </div>
          </div>

          <div className="footer-meta-cell">
            <span className="footer-tick footer-tick-tl" aria-hidden="true" />
            <span className="footer-tick footer-tick-bl" aria-hidden="true" />
            <div>
              <h2 className="footer-cell-label">Connect</h2>
              <div className="footer-connect-body">
                <FooterCopyEmail email={contact.email} />
                <p className="footer-location">{contact.location}</p>
                <p className="availability">
                  <span aria-hidden="true" />
                  Available for projects
                </p>
              </div>
            </div>
          </div>

          <div className="footer-meta-cell">
            <span className="footer-tick footer-tick-tl" aria-hidden="true" />
            <span className="footer-tick footer-tick-bl" aria-hidden="true" />
            <div>
              <h2 className="footer-cell-label">Connect</h2>
              <FooterSocials />
            </div>
          </div>
        </div>

        {/* Row 3: Full-width giant interactive fluid kinetic wave wordmark */}
        <div className="footer-wordmark-cell">
          <InteractiveKineticWordmark text="SOUMEN." />
        </div>
      </div>
    </footer>
  );
}
