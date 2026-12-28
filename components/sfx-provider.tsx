"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { triggerSfx, unlockSfxContext, type SfxKind } from "@/lib/ui-sfx";

const STORAGE_KEY = "soumen-ui-sfx";

interface SfxContextValue {
  enabled: boolean;
  toggleSfx: () => void;
  playSfx: (kind: SfxKind) => void;
}

const SfxContext = createContext<SfxContextValue>({
  enabled: false,
  toggleSfx: () => {},
  playSfx: () => {},
});

export function SfxProvider({ children }: { children: ReactNode }) {
  // Always start OFF on SSR & initial client render to avoid hydration mismatches
  // and respect browser autoplay policies.
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved === "1") {
        enabledRef.current = true;
        // Sync persisted session preference post-mount (hydration-safe).
        queueMicrotask(() => setEnabled(true));
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }, []);

  const toggleSfx = useCallback(() => {
    if (!enabledRef.current) {
      unlockSfxContext();
      enabledRef.current = true;
      setEnabled(true);
      try {
        window.sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {}
      triggerSfx("toggleOn");
    } else {
      // Play soft release click right before muting.
      triggerSfx("toggleOff");
      enabledRef.current = false;
      setEnabled(false);
      try {
        window.sessionStorage.setItem(STORAGE_KEY, "0");
      } catch {}
    }
  }, []);

  const playSfx = useCallback((kind: SfxKind) => {
    if (!enabledRef.current) return;
    triggerSfx(kind);
  }, []);

  return (
    <SfxContext.Provider value={{ enabled, toggleSfx, playSfx }}>
      {children}
    </SfxContext.Provider>
  );
}

export function useSfx() {
  return useContext(SfxContext);
}
