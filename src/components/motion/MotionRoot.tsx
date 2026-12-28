"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";

// Seul écouteur de défilement du site (specs/06 §4.3). Les composants qui
// bougent s'enregistrent par useMotionFrame : toutes les lectures, puis
// toutes les écritures, une fois par image.

export interface FrameMetrics {
  scrollY: number;
  viewportW: number;
  viewportH: number;
}

export type FrameCallback = {
  read(m: FrameMetrics): void; // mesures : getBoundingClientRect uniquement
  write(m: FrameMetrics): void; // écritures : style.transform et style.opacity uniquement
  /** Vide transform et opacity posés, au retrait du rappel (mouvement coupé ou démontage). */
  reset?(): void;
};

interface MotionRegistry {
  enabled: boolean;
  register(cb: FrameCallback): () => void;
}

const MotionContext = createContext<MotionRegistry | null>(null);

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribeReduce(onChange: () => void): () => void {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const motionAllowed = () => !window.matchMedia(REDUCE).matches;
const motionOnServer = () => false;

export function MotionRoot({ children }: { children: React.ReactNode }) {
  const enabled = useSyncExternalStore(subscribeReduce, motionAllowed, motionOnServer);
  const callbacks = useRef(new Set<FrameCallback>());
  const requestRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!enabled) return;
    const registered = callbacks.current;
    const root = document.documentElement;
    let pending = 0;

    const frame = () => {
      pending = 0;
      const m: FrameMetrics = {
        scrollY: window.scrollY,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
      };
      for (const cb of registered) cb.read(m);
      for (const cb of registered) cb.write(m);
    };
    const request = () => {
      if (pending === 0) pending = window.requestAnimationFrame(frame);
    };

    root.setAttribute("data-motion", "on");
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request, { passive: true });
    requestRef.current = request;
    request();

    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (pending !== 0) window.cancelAnimationFrame(pending);
      requestRef.current = () => {};
      root.removeAttribute("data-motion");
    };
  }, [enabled]);

  const registry = useMemo<MotionRegistry>(
    () => ({
      enabled,
      register(cb) {
        callbacks.current.add(cb);
        requestRef.current();
        return () => {
          callbacks.current.delete(cb);
        };
      },
    }),
    [enabled],
  );

  return <MotionContext.Provider value={registry}>{children}</MotionContext.Provider>;
}

export function useMotionEnabled(): boolean {
  return useContext(MotionContext)?.enabled ?? false;
}

/** Enregistre un rappel d'image. Sans effet si le mouvement est coupé. */
export function useMotionFrame(cb: FrameCallback): void {
  const registry = useContext(MotionContext);
  const latest = useRef(cb);
  useEffect(() => {
    latest.current = cb;
  });

  const enabled = registry?.enabled ?? false;
  useEffect(() => {
    if (!registry || !enabled) return;
    const unregister = registry.register({
      read: (m) => latest.current.read(m),
      write: (m) => latest.current.write(m),
    });
    return () => {
      unregister();
      latest.current.reset?.();
    };
  }, [registry, enabled]);
}
