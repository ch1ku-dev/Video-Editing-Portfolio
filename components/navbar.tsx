"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import localFont from "next/font/local";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { playEntrance, useServerRenderedMount } from "./entrance-motion";
import { useSfx } from "./sfx-provider";
import { getPendingIntroExit } from "./site-intro";

const satoshi = localFont({
  src: "../public/fonts/Satoshi-Bold.woff2",
  weight: "700",
  style: "normal",
  display: "swap",
  variable: "--font-satoshi",
});

const primaryLinks = [
  { href: "/", label: "Home" },
  { href: "/work", label: "My Work" },
  { href: "/info", label: "Info" },
];

const hireLink = { href: "/hire", label: "Hire Me ↗" };
const links = [...primaryLinks, hireLink];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const serverRendered = useServerRenderedMount();
  const { enabled: sfxEnabled, toggleSfx, playSfx } = useSfx();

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
      <nav aria-label="Main navigation" className="nav-shell">
        <Link
          href="/"
          className="logo"
          data-magnetic=""
          aria-label="Soumen Mandal — Home"
          onClick={() => {
            playSfx("tick");
            setOpen(false);
          }}
        >
          sm.
        </Link>
        <div className="nav-right">
          <div className="desktop-links">
            {primaryLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link"
                aria-current={pathname === link.href ? "page" : undefined}
                data-magnetic=""
                onClick={() => playSfx("tick")}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            className="nav-sfx-pill"
            data-sfx={sfxEnabled ? "on" : "off"}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? "Disable UI sound effects" : "Enable UI sound effects"}
            onClick={toggleSfx}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 6.2H5l3.5-2.8v9.2L5 9.8H2.5a.7.7 0 0 1-.7-.7V6.9a.7.7 0 0 1 .7-.7Z" />
              {sfxEnabled ? (
                <>
                  <path d="M11.2 5.6a3.4 3.4 0 0 1 0 4.8" />
                  <path d="M13.2 3.8a6 6 0 0 1 0 8.4" />
                </>
              ) : (
                <path d="M11.3 6.2 14.5 9.8M14.5 6.2 11.3 9.8" />
              )}
            </svg>
            <span className="nav-sfx-label">SFX</span>
          </button>
          <Link
            href={hireLink.href}
            className="nav-cta desktop-cta"
            aria-current={pathname === hireLink.href ? "page" : undefined}
            data-magnetic=""
            onClick={() => playSfx("tick")}
          >
            {hireLink.label}
          </Link>
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => {
              playSfx("tick");
              setOpen(!open);
            }}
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
        </div>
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
            onClick={() => {
              playSfx("tick");
              setOpen(false);
            }}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
