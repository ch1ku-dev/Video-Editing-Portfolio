"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import {
  entranceStagger,
  playEntrance,
  useServerRenderedMount,
} from "./entrance-motion";
import { getPendingIntroExit } from "./site-intro";

export function PageMotion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const serverRendered = useServerRenderedMount();

  useLayoutEffect(() => {
    const scope = container.current;
    if (!scope) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const introExit = getPendingIntroExit();
      const alreadyVisible = serverRendered.current && !introExit;
      const entering = scope.querySelectorAll(
        "[data-page-enter], [data-title-enter]",
      );
      const cancelEntrance =
        entering.length && !alreadyVisible
          ? playEntrance(entering, introExit, entranceStagger)
          : undefined;

      const isMobileViewport = window.matchMedia(
        "(max-width: 767px), (hover: none) and (pointer: coarse)",
      ).matches;
      const revealSelector = isMobileViewport
        ? "[data-scroll-reveal], [data-scroll-reveal-mobile]"
        : "[data-scroll-reveal]";

      const allSections = Array.from(
        scope.querySelectorAll<HTMLElement>(revealSelector),
      );
      const sections = alreadyVisible
        ? allSections.filter((section) => {
            const { top, bottom } = section.getBoundingClientRect();
            return bottom <= 0 || top >= window.innerHeight;
          })
        : allSections;

      if (!sections.length || !("IntersectionObserver" in window)) {
        return cancelEntrance;
      }

      // Exact CSS transition: opacity 0->1 + translateY(14px)->0 over 550ms cubic-bezier(0.22, 1, 0.36, 1)
      sections.forEach((section) => {
        section.setAttribute("data-reveal-ready", "true");
        section.removeAttribute("data-revealed");
      });

      const reveal = (element: Element) => {
        element.setAttribute("data-revealed", "true");
      };

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            reveal(entry.target);
          });
        },
        { threshold: isMobileViewport ? 0.04 : 0.08 },
      );

      let active = true;
      const observeSections = () => {
        if (active) sections.forEach((section) => observer.observe(section));
      };
      if (introExit) {
        void introExit.then(observeSections, observeSections);
      } else {
        observeSections();
      }

      function revealFocused(event: FocusEvent) {
        if (!(event.target instanceof Element)) return;
        const section = event.target.closest(revealSelector);
        if (!section || !scope?.contains(section)) return;
        observer.unobserve(section);
        reveal(section);
      }
      scope.addEventListener("focusin", revealFocused);

      return () => {
        active = false;
        cancelEntrance?.();
        observer.disconnect();
        scope.removeEventListener("focusin", revealFocused);
      };
    });

    return () => media.revert();
  }, [serverRendered]);

  return (
    <div ref={container} className={className}>
      {children}
    </div>
  );
}
