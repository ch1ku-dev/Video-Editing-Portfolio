"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
} from "./theme-config";

export { THEME_CHANGE_EVENT, THEME_STORAGE_KEY, type Theme };

export function readDomTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

export function applyTheme(next: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", next);
  root.classList.toggle("dark", next === "dark");

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage failures (e.g. private browsing restrictions).
  }

  window.dispatchEvent(new CustomEvent<Theme>(THEME_CHANGE_EVENT, { detail: next }));
}

export function toggleDomTheme(): Theme {
  const next: Theme = readDomTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}

/**
 * Subscribes to theme changes from the custom "sm-theme-change" event,
 * cross-tab localStorage updates, and direct data-theme attribute mutations.
 */
export function subscribeToTheme(listener: (theme: Theme) => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let lastTheme = readDomTheme();
  const notify = () => {
    const current = readDomTheme();
    if (current !== lastTheme) {
      lastTheme = current;
      listener(current);
    }
  };

  const onCustomEvent = (event: Event) => {
    const detail = (event as CustomEvent<Theme>).detail;
    if (detail === "dark" || detail === "light") {
      if (detail !== lastTheme) {
        lastTheme = detail;
        listener(detail);
      }
      return;
    }
    notify();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    const next: Theme = event.newValue === "dark" ? "dark" : "light";
    const root = document.documentElement;
    if (root.getAttribute("data-theme") !== next) {
      root.setAttribute("data-theme", next);
      root.classList.toggle("dark", next === "dark");
    }
    notify();
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes" && mutation.attributeName === "data-theme") {
        notify();
        break;
      }
    }
  });

  window.addEventListener(THEME_CHANGE_EVENT, onCustomEvent);
  window.addEventListener("storage", onStorage);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onCustomEvent);
    window.removeEventListener("storage", onStorage);
    observer.disconnect();
  };
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme>(
    subscribeToTheme,
    readDomTheme,
    () => "light",
  );

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    return toggleDomTheme();
  }, []);

  return {
    theme,
    isDark: theme === "dark",
    setTheme,
    toggleTheme,
  };
}
