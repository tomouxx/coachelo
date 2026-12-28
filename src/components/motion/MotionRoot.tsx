"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { smoothToward } from "./math";

// Seul écouteur de défilement du site (specs/06 §4.3). Les composants qui
// bougent s'enregistrent par useMotionFrame : toutes les lectures, puis
// toutes les écritures, une fois par image.
//
// Avec une souris, le défilement avance par crans : les effets suivent alors
// un défilement lissé, qui rattrape le vrai en une fraction de seconde. Au
// doigt, le défilement est déjà continu et rien n'est lissé.

export interface FrameMetrics {
  /** Défilement suivi par les effets : lissé à la souris, réel au doigt. */
  scrollY: number;
  /** Retard du défilement lissé sur le vrai, en px. À ajouter au `top` mesuré d'un élément. */
  lag: number;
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
const FINE_POINTER = "(hover: hover) and (pointer: fine)";
/** Constante de temps du lissage, en ms. */
const SMOOTH_MS = 110;
/** Écart en px sous lequel le défilement lissé rejoint le vrai. */
const SETTLED_PX = 0.5;
/** Durée d'image maximale prise en compte, pour un onglet resté en arrière-plan. */
const MAX_FRAME_MS = 64;
const NOMINAL_FRAME_MS = 16;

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
    const fine = window.matchMedia(FINE_POINTER);
    let pending = 0;
    let smooth = window.scrollY;
    let last = 0;

    const request = () => {
      if (pending === 0) pending = window.requestAnimationFrame(frame);
    };
    function frame(now: number) {
      pending = 0;
      const real = window.scrollY;
      // Première image d'une série : pas de mesure du temps écoulé, durée nominale.
      const dt = last === 0 ? NOMINAL_FRAME_MS : Math.min(MAX_FRAME_MS, now - last);
      smooth = fine.matches ? smoothToward(smooth, real, dt, SMOOTH_MS) : real;
      if (Math.abs(real - smooth) < SETTLED_PX) smooth = real;
      const m: FrameMetrics = {
        scrollY: smooth,
        lag: real - smooth,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
      };
      for (const cb of registered) cb.read(m);
      for (const cb of registered) cb.write(m);
      // Tant que le lissage n'a pas rattrapé le défilement, les images s'enchaînent.
      if (smooth === real) last = 0;
      else {
        last = now;
        request();
      }
    }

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
