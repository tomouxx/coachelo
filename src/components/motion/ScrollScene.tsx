"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { enterProgress } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Scène suivie pendant son passage dans la fenêtre : un bloc dans le flux de la
// page, jamais collé à l'écran, dont la progression va de 0 à 1 selon la
// position de son bord haut (specs/06 §4.4). La page défile donc sans arrêt et
// les effets se jouent au passage. La progression n'est pas un état React :
// elle est poussée aux abonnés dans la phase d'écriture.

/** Reçoit la progression (0 à 1), ou `null` quand le mouvement est coupé. */
export type ProgressListener = (progress: number | null) => void;

export interface SceneProgress {
  subscribe(listener: ProgressListener): () => void;
  get(): number;
}

const SceneContext = createContext<SceneProgress | null>(null);

/** Progression de la scène la plus proche qui contient le composant, ou `null` hors scène. */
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

export interface ScrollSceneProps {
  /**
   * Position du bord haut de la scène où la progression vaut 0, en hauteurs de
   * fenêtre : 1 au bas de l'écran, 0 en haut, négatif une fois la scène sortie.
   */
  from?: number;
  /** Position du bord haut où la progression atteint 1. */
  to?: number;
  as?: "section" | "div";
  id?: string;
  className?: string;
  children: ReactNode;
}

export function ScrollScene({ from = 0.9, to = 0.2, as: Tag = "section", id, className, children }: ScrollSceneProps) {
  const ref = useRef<HTMLElement>(null);
  const [scene] = useState(createSceneProgress);
  const measured = useRef(0);
  const shown = useRef<number | null>(null);

  useMotionFrame({
    read(m) {
      const el = ref.current;
      if (!el) return;
      measured.current = enterProgress(el.getBoundingClientRect().top, m.viewportH, from, to);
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

  return (
    <SceneContext.Provider value={scene}>
      <Tag ref={ref as React.RefObject<HTMLDivElement>} id={id} className={className}>
        {children}
      </Tag>
    </SceneContext.Provider>
  );
}
