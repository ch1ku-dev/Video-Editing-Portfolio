"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import gsap from "gsap";
import localFont from "next/font/local";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { playEntrance, useServerRenderedMount } from "./entrance-motion";
import { LiquidGlassNavFilter } from "./liquid-glass-nav-filter";
import { getPendingIntroExit } from "./site-intro";

const satoshi = localFont({
  src: "../public/fonts/Satoshi-Bold.woff2",
  weight: "700",
  style: "normal",
  display: "swap",
  variable: "--font-satoshi",
});

const links = [
  { href: "/", label: "Home" },
  { href: "/work", label: "My Work" },
  { href: "/info", label: "Info" },
  { href: "/hire", label: "Hire Me ↗" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const navShell = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const serverRendered = useServerRenderedMount();

  const handleNavPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const el = navShell.current;
    if (!el || event.pointerType !== "mouse") return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const y = ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
    el.style.setProperty("--glass-mx", `${x.toFixed(1)}%`);
    el.style.setProperty("--glass-my", `${y.toFixed(1)}%`);
    el.setAttribute("data-glint", "true");
  };

  const handleNavPointerLeave = () => {
    navShell.current?.removeAttribute("data-glint");
  };

  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const introExit = getPendingIntroExit();
      if (header.current && (introExit || !serverRendered.current)) {
        return playEntrance(header.current, introExit);
      }
    });
    return () => media.revert();
  }, [serverRendered]);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const next = window.scrollY > 36;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const outside = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 641px)");
    const resize = () => {
      if (desktop.matches) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    desktop.addEventListener("change", resize);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      desktop.removeEventListener("change", resize);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  return (
    <header
      className={`site-header ${satoshi.variable}`}
      data-scrolled={scrolled ? "true" : undefined}
      ref={header}
    >
      <LiquidGlassNavFilter targetRef={navShell} />
      <nav
        ref={navShell}
        aria-label="Main navigation"
        className="nav-shell"
        onPointerMove={handleNavPointerMove}
        onPointerLeave={handleNavPointerLeave}
      >
        <Link
          href="/"
          className="logo"
          data-magnetic=""
          aria-label="Soumen Mandal — Home"
          onClick={() => setOpen(false)}
        >
          sm.
        </Link>
        <div className="desktop-links">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={link.href === "/hire" ? "nav-cta" : "nav-link"}
              aria-current={pathname === link.href ? "page" : undefined}
              data-magnetic=""
            >
              {link.label}
            </Link>
          ))}
        </div>
        <button
          ref={toggle}
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          <span>{open ? "Close" : "Menu"}</span>
          <span
            className={`menu-icon ${open ? "is-open" : ""}`}
            aria-hidden="true"
          >
            <i />
            <i />
          </span>
        </button>
      </nav>
      <nav
        id="mobile-navigation"
        aria-label="Mobile navigation"
        className="mobile-links"
        hidden={!open}
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={pathname === link.href ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
