"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { activeIndex } from "./math";
import { useSceneProgress } from "./PinnedScene";

// Images superposées qui se relaient selon la progression de la scène
// épinglée, avec la liste de leurs légendes (specs/06 §4.4). Sans mouvement,
// les images sont empilées l'une sous l'autre.

export interface CrossFadeItem {
  image: ReactNode;
  caption: ReactNode;
}

export interface CrossFadeProps {
  items: CrossFadeItem[];
  className?: string;
  captionsClassName?: string;
  framesClassName?: string;
}

export function CrossFade({ items, className, captionsClassName, framesClassName }: CrossFadeProps) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scene) return;
    return scene.subscribe((progress) => {
      const root = ref.current;
      if (!root) return;
      const frames = root.querySelectorAll<HTMLElement>("[data-frame]");
      const captions = root.querySelectorAll<HTMLElement>("[data-caption]");
      const active = progress === null ? -1 : activeIndex(progress, frames.length);
      frames.forEach((el, i) => {
        el.style.opacity = progress === null ? "" : i === active ? "1" : "0";
      });
      captions.forEach((el, i) => {
        el.style.opacity = progress === null ? "" : i === active ? "1" : "0.4";
      });
    });
  }, [scene]);

  return (
    <div ref={ref} className={className}>
      <ol className={captionsClassName}>
        {items.map((item, i) => (
          <li key={i} data-caption="" className="motion-caption">
            {item.caption}
          </li>
        ))}
      </ol>
      <div className={`motion-frames ${framesClassName ?? ""}`}>
        {items.map((item, i) => (
          <div key={i} data-frame="" className="motion-frame">
            {item.image}
          </div>
        ))}
      </div>
    </div>
  );
}
