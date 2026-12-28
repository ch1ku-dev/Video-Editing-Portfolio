"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRef, type PointerEvent } from "react";

interface FooterMagneticArrowProps {
  href: string;
  label?: string;
}

export function FooterMagneticArrow({
  href,
  label = "Start a project",
}: FooterMagneticArrowProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  const handleMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = linkRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const dx = ((event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1)) * 18;
    const dy = ((event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1)) * 18;
    node.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  };

  const handleLeave = () => {
    const node = linkRef.current;
    if (!node) return;
    node.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <Link
      ref={linkRef}
      href={href}
      className="footer-cta-orb"
      aria-label={label}
      data-magnetic=""
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
    >
      <ArrowUpRight aria-hidden="true" strokeWidth={1.6} />
    </Link>
  );
}
