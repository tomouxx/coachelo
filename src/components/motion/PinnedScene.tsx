"use client";

import { createContext, useContext, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { pinProgress } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Scène épinglée : une section haute de `heightVh` sous [data-motion="on"],
// dont l'enfant reste collé en haut de l'écran (specs/06 §4.4). La
// progression n'est pas un état React : elle est poussée aux abonnés dans la
// phase d'écriture.

/** Reçoit la progression (0 à 1), ou `null` quand le mouvement est coupé. */
export type ProgressListener = (progress: number | null) => void;

export interface SceneProgress {
  subscribe(listener: ProgressListener): () => void;
  get(): number;
}

const SceneContext = createContext<SceneProgress | null>(null);

/** Progression de la scène épinglée qui contient le composant, ou `null` hors scène. */
export function useSceneProgress(): SceneProgress | null {
  return useContext(SceneContext);
}

function createSceneProgress(): SceneProgress & { push(p: number | null): void } {
  const listeners = new Set<ProgressListener>();
  let current = 0;
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: () => current,
    push(p) {
      if (p !== null) current = p;
      for (const l of listeners) l(p);
    },
  };
}

/** Écart de progression sous lequel la valeur lissée rejoint la mesure. */
const PROGRESS_EPSILON = 0.0005;

export interface PinnedSceneProps {
  heightVh: number;
  id?: string;
  className?: string;
  children: ReactNode | ((progress: SceneProgress) => ReactNode);
}

export function PinnedScene({ heightVh, id, className, children }: PinnedSceneProps) {
  const ref = useRef<HTMLElement>(null);
  const [scene] = useState(createSceneProgress);
  const measured = useRef(0);
  const shown = useRef<number | null>(null);

  useMotionFrame({
    read(m) {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      measured.current = pinProgress(rect.top, rect.height, m.viewportH);
    },
    write(m) {
      // Première image : la progression mesurée, sans transition depuis zéro.
      shown.current = shown.current === null ? measured.current : m.ease(shown.current, measured.current, PROGRESS_EPSILON);
      scene.push(shown.current);
    },
    reset() {
      shown.current = null;
      scene.push(null);
    },
  });

  const style = { "--pin-height": `${heightVh}vh` } as CSSProperties;
  return (
    <SceneContext.Provider value={scene}>
      <section ref={ref} id={id} className={`motion-pin ${className ?? ""}`} style={style}>
        <div className="motion-pin-sticky">{typeof children === "function" ? children(scene) : children}</div>
      </section>
    </SceneContext.Provider>
  );
}
