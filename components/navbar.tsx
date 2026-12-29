"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import gsap from "gsap";
import { Moon, Sun } from "lucide-react";
import localFont from "next/font/local";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { playEntrance, useServerRenderedMount } from "./entrance-motion";
import { LiquidGlassNavFilter } from "./liquid-glass-nav-filter";
import { getPendingIntroExit } from "./site-intro";
import { toggleDomTheme } from "./theme";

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

const hireLink = { href: "/hire", label: "Hire Me" };
const links = [...primaryLinks, { href: "/hire", label: "Hire Me ↗" }];

// Critically damped liquid-glass spring (zero bounce, silky glide)
const PILL_STIFFNESS = 260;
const PILL_DAMPING = 32;
const PILL_MASS = 0.9;

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const navShell = useRef<HTMLElement>(null);
  const linksTrack = useRef<HTMLDivElement>(null);
  const hoverPill = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const serverRendered = useServerRenderedMount();

  // Imperative spring state for the sliding hover pill (zero React re-renders on hover).
  const pillState = useRef({
    visible: false,
    x: 0,
    w: 0,
    tx: 0,
    tw: 0,
    vx: 0,
    vw: 0,
    rafId: 0,
    lastTime: 0,
  });

  useEffect(() => {
    const state = pillState.current;
    return () => {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    };
  }, []);

  const ensurePillLoop = useCallback(() => {
    const s = pillState.current;
    if (s.rafId) return;

    const step = (now: number) => {
      const pill = hoverPill.current;
      if (!pill) {
        s.rafId = 0;
        return;
      }

      const dt = s.lastTime ? Math.min((now - s.lastTime) / 1000, 0.05) : 1 / 60;
      s.lastTime = now;

      const ax = ((s.tx - s.x) * PILL_STIFFNESS - s.vx * PILL_DAMPING) / PILL_MASS;
      const aw = ((s.tw - s.w) * PILL_STIFFNESS - s.vw * PILL_DAMPING) / PILL_MASS;
      s.vx += ax * dt;
      s.vw += aw * dt;
      s.x += s.vx * dt;
      s.w += s.vw * dt;

      pill.style.transform = `translate3d(${s.x.toFixed(2)}px, 0, 0)`;
      pill.style.width = `${Math.max(0, s.w).toFixed(2)}px`;

      const settled =
        Math.abs(s.tx - s.x) < 0.12 &&
        Math.abs(s.tw - s.w) < 0.12 &&
        Math.abs(s.vx) < 0.8 &&
        Math.abs(s.vw) < 0.8;

      if (settled) {
        s.x = s.tx;
        s.w = s.tw;
        s.vx = 0;
        s.vw = 0;
        s.lastTime = 0;
        s.rafId = 0;
        pill.style.transform = `translate3d(${s.x.toFixed(2)}px, 0, 0)`;
        pill.style.width = `${Math.max(0, s.w).toFixed(2)}px`;
        return;
      }

      s.rafId = window.requestAnimationFrame(step);
    };

    s.lastTime = 0;
    s.rafId = window.requestAnimationFrame(step);
  }, []);

  const moveHoverPillTo = useCallback(
    (target: HTMLElement) => {
      const pill = hoverPill.current;
      const track = linksTrack.current;
      if (!pill || !track) return;

      const s = pillState.current;
      const trackRect = track.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const nextX = targetRect.left - trackRect.left;
      const nextW = targetRect.width;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      s.tx = nextX;
      s.tw = nextW;

      if (!s.visible || reducedMotion) {
        s.x = nextX;
        s.w = nextW;
        s.vx = 0;
        s.vw = 0;
        pill.style.transform = `translate3d(${nextX.toFixed(2)}px, 0, 0)`;
        pill.style.width = `${nextW.toFixed(2)}px`;
        pill.style.opacity = "1";
        s.visible = true;
        return;
      }

      pill.style.opacity = "1";
      ensurePillLoop();
    },
    [ensurePillLoop],
  );

  const hideHoverPill = useCallback(() => {
    const pill = hoverPill.current;
    const s = pillState.current;
    s.visible = false;
    if (pill) {
      pill.style.opacity = "0";
    }
  }, []);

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
          aria-label="Soumen Mandal — Home"
          onClick={() => setOpen(false)}
        >
          sm.
        </Link>
        <div className="nav-group">
          <div
            ref={linksTrack}
            className="desktop-links"
            onPointerLeave={hideHoverPill}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                hideHoverPill();
              }
            }}
          >
            <span ref={hoverPill} className="nav-hover-pill" aria-hidden="true" />
            {primaryLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="nav-link"
                aria-current={pathname === link.href ? "page" : undefined}
                onPointerEnter={(event) => moveHoverPillTo(event.currentTarget)}
                onFocus={(event) => moveHoverPillTo(event.currentTarget)}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            className="theme-toggle"
            aria-label="Toggle color theme"
            onClick={() => toggleDomTheme()}
          >
            <span className="theme-toggle-icon theme-toggle-sun" aria-hidden="true">
              <Sun size={15} strokeWidth={1.85} />
            </span>
            <span className="theme-toggle-icon theme-toggle-moon" aria-hidden="true">
              <Moon size={15} strokeWidth={1.85} />
            </span>
          </button>
          <Link
            href={hireLink.href}
            className="nav-cta desktop-cta"
            aria-current={pathname === hireLink.href ? "page" : undefined}
          >
            <span>{hireLink.label}</span>
            <span className="nav-cta-arrow" aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="mobile-controls">
          <button
            type="button"
            className="theme-toggle"
            aria-label="Toggle color theme"
            onClick={() => toggleDomTheme()}
          >
            <span className="theme-toggle-icon theme-toggle-sun" aria-hidden="true">
              <Sun size={15} strokeWidth={1.85} />
            </span>
            <span className="theme-toggle-icon theme-toggle-moon" aria-hidden="true">
              <Moon size={15} strokeWidth={1.85} />
            </span>
          </button>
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
            onClick={() => setOpen(false)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
