"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { smoothToward } from "./math";

// Seul écouteur de défilement du site (specs/06 §4.3). Les composants qui
// bougent s'enregistrent par useMotionFrame : toutes les lectures, puis
// toutes les écritures, une fois par image.
//
// Avec une souris, le défilement avance par crans. Chaque composant mesure
// alors sa valeur cible sur la page réelle, puis s'en approche par `ease` en
// une fraction de seconde : c'est la valeur écrite qui est lissée, jamais la
// mesure. Pendant un défilement continu au pavé tactile, le lissage est presque
// nul pour que rien ne traîne. Au doigt, `ease` rend la cible.

export interface FrameMetrics {
  scrollY: number;
  viewportW: number;
  viewportH: number;
  /**
   * Valeur à écrire pour passer de `current` à `target`. Rend `target` dès que
   * l'écart passe sous `epsilon`, sinon demande une image de plus.
   */
  ease(current: number, target: number, epsilon: number): number;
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
/** Constante de temps du lissage après un cran de molette, en ms. */
const SMOOTH_MS = 110;
/** Constante de temps pendant un défilement continu (pavé tactile) : presque immédiat. */
const SMOOTH_CONTINUOUS_MS = 35;
/** Saut de défilement entre deux images, en px, au-delà duquel on reconnaît un cran de molette. */
const NOTCH_PX = 45;
/** Durée pendant laquelle le lissage de molette reste en place après un cran, en ms. */
const NOTCH_HOLD_MS = 260;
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
    let last = 0;
    let previousY = window.scrollY;
    let notchUntil = 0;

    const request = () => {
      if (pending === 0) pending = window.requestAnimationFrame(frame);
    };
    function frame(now: number) {
      pending = 0;
      // Première image d'une série : pas de mesure du temps écoulé, durée nominale.
      const dt = last === 0 ? NOMINAL_FRAME_MS : Math.min(MAX_FRAME_MS, now - last);
      const smoothing = fine.matches;
      const y = window.scrollY;
      if (Math.abs(y - previousY) > NOTCH_PX) notchUntil = now + NOTCH_HOLD_MS;
      previousY = y;
      const tau = now < notchUntil ? SMOOTH_MS : SMOOTH_CONTINUOUS_MS;
      let moving = false;
      const m: FrameMetrics = {
        scrollY: y,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        ease(current, target, epsilon) {
          if (!smoothing) return target;
          const next = smoothToward(current, target, dt, tau);
          if (Math.abs(target - next) < epsilon) return target;
          moving = true;
          return next;
        },
      };
      for (const cb of registered) cb.read(m);
      for (const cb of registered) cb.write(m);
      // Tant qu'une valeur n'a pas rejoint sa cible, les images s'enchaînent.
      if (moving) {
        last = now;
        request();
      } else last = 0;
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
