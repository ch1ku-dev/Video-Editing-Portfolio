import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { contact } from "@/src/data/site";
import { HeroBackground } from "./hero-background";
import { HeroCraftCopy } from "./hero-craft-copy";
import { HeroParallax } from "./hero-parallax";
import { HeroShowreelStage } from "./hero-showreel-stage";
import { LiquidHeroName } from "./liquid-hero-name";
import { NlePlayheadMarker, NleScrollTimecode } from "./nle-scroll-timecode";
import { PageMotion } from "./page-motion";

export function Hero() {
  return (
    <section
      id="home"
      className="studio-hero"
      data-scene=""
      aria-labelledby="hero-title"
    >
      <HeroBackground />
      <PageMotion className="studio-frame">
        <HeroParallax className="studio-hero-grid">
          <div className="studio-hero-copy" data-parallax-col="left">
            <p className="studio-kicker" data-page-enter>
              <span aria-hidden="true" /> Video Editor &amp; Motion Designer
            </p>
            <h1
              id="hero-title"
              className="studio-hero-title"
              aria-label="Soumen Mandal"
            >
              <span className="studio-name-mask">
                <LiquidHeroName />
              </span>
              <span className="studio-name-mask">
                <span data-title-enter>
                  <em>Mandal</em>
                  <i aria-hidden="true">.</i>
                </span>
              </span>
            </h1>
            <HeroCraftCopy />
            <div className="studio-actions" data-page-enter>
              <Link
                href="#featured-projects"
                className="studio-button studio-button-primary"
              >
                Explore work <ArrowDown size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/hire"
                className="studio-button studio-button-text"
              >
                Get in touch <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div
            className="studio-hero-visual"
            data-parallax-col="right"
            data-page-enter
          >
            <HeroShowreelStage />
          </div>
        </HeroParallax>

        <div className="studio-hero-meta" data-page-enter>
          <NlePlayheadMarker />
          <span>{contact.location}</span>
          <span className="availability">
            <span aria-hidden="true" /> Available for projects
          </span>
          <span className="hero-craft-stamp">
            100% Human-Crafted · Zero AI Slop
          </span>
          <NleScrollTimecode />
        </div>
      </PageMotion>
    </section>
  );
}
