"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface HeroParallaxProps {
  children: ReactNode;
  className?: string;
}

/**
 * Applies subtle opposing vertical scroll parallax (GPU translate3d only)
 * between the left hero copy column and the right showreel stage.
 */
export function HeroParallax({ children, className }: HeroParallaxProps) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const leftCol = grid.querySelector<HTMLElement>("[data-parallax-col='left']");
    const rightCol = grid.querySelector<HTMLElement>("[data-parallax-col='right']");
    if (!leftCol && !rightCol) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;
    let currentProgress = 0;
    let targetProgress = 0;

    const clearTransforms = () => {
      if (leftCol) leftCol.style.transform = "";
      if (rightCol) rightCol.style.transform = "";
    };

    const measure = () => {
      const hero = grid.closest("section") ?? grid;
      const height = Math.max(hero.getBoundingClientRect().height, window.innerHeight, 1);
      targetProgress = Math.max(0, Math.min(1, window.scrollY / height));
    };

    const tick = () => {
      rafId = 0;
      if (motionQuery.matches) {
        clearTransforms();
        return;
      }
      // Subtle damping for silk-smooth scroll response.
      currentProgress += (targetProgress - currentProgress) * 0.16;
      const leftY = currentProgress * -36;
      const rightY = currentProgress * 44;

      if (leftCol) leftCol.style.transform = `translate3d(0, ${leftY.toFixed(2)}px, 0)`;
      if (rightCol) rightCol.style.transform = `translate3d(0, ${rightY.toFixed(2)}px, 0)`;

      if (Math.abs(targetProgress - currentProgress) > 0.0005) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      if (motionQuery.matches) return;
      measure();
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onPreferenceChange = () => {
      if (motionQuery.matches) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        clearTransforms();
      } else {
        onScroll();
      }
    };

    measure();
    currentProgress = targetProgress;
    if (!motionQuery.matches && targetProgress > 0) {
      if (leftCol) {
        leftCol.style.transform = `translate3d(0, ${(currentProgress * -36).toFixed(2)}px, 0)`;
      }
      if (rightCol) {
        rightCol.style.transform = `translate3d(0, ${(currentProgress * 44).toFixed(2)}px, 0)`;
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    motionQuery.addEventListener("change", onPreferenceChange);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      motionQuery.removeEventListener("change", onPreferenceChange);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearTransforms();
    };
  }, []);

  return (
    <div ref={gridRef} className={className}>
      {children}
    </div>
  );
}
