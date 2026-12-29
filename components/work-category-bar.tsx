"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface WorkCategoryItem {
  readonly id: string;
  readonly href: string;
  readonly label: string;
}

export function WorkCategoryBar({
  items,
}: {
  items: readonly WorkCategoryItem[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  const positionPill = useCallback(
    (targetId: string, instant = false) => {
      const track = trackRef.current;
      const pill = pillRef.current;
      if (!track || !pill) return;

      const idx = items.findIndex((item) => item.id === targetId);
      const link = idx >= 0 ? linkRefs.current[idx] : null;
      if (!link) {
        pill.style.opacity = "0";
        return;
      }

      if (instant) {
        pill.style.transition = "none";
      } else {
        pill.style.transition = "";
      }

      pill.style.transform = `translate3d(${link.offsetLeft}px, 0, 0)`;
      pill.style.width = `${link.offsetWidth}px`;
      pill.style.opacity = "1";

      if (instant) {
        // Force style commit before restoring animated transitions.
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    },
    [items],
  );

  useEffect(() => {
    positionPill(activeId, true);
    const onResize = () => positionPill(activeId, true);
    window.addEventListener("resize", onResize, { passive: true });
    void document.fonts?.ready.then(() => positionPill(activeId, true));
    return () => window.removeEventListener("resize", onResize);
  }, [activeId, positionPill]);

  useEffect(() => {
    if (items.length === 0 || !("IntersectionObserver" in window)) return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topEntry = visible[0];
        if (topEntry?.target.id) {
          setActiveId(topEntry.target.id);
        }
      },
      { rootMargin: "-22% 0px -60% 0px", threshold: 0 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  const handleClick = (id: string) => {
    setActiveId(id);
    positionPill(id, false);
  };

  return (
    <nav className="work-index-scroll" aria-label="Jump to work category" data-page-enter>
      <div ref={trackRef} className="work-index">
        <span ref={pillRef} className="work-index-active-pill" aria-hidden="true" />
        {items.map((item, index) => {
          const isActive = activeId === item.id;
          return (
            <a
              key={item.id}
              ref={(el) => {
                linkRefs.current[index] = el;
              }}
              href={item.href}
              className="work-index-pill"
              data-active={isActive ? "true" : undefined}
              onClick={() => handleClick(item.id)}
            >
              <span>{item.label}</span>
              <span className="work-index-arrow" aria-hidden="true">
                ↓
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
