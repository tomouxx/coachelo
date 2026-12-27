import { Children, type CSSProperties, type ReactNode } from "react";

// Cartes qui s'empilent en collant sous l'en-tête de 72 px (specs/06 §4.4).
// CSS seul : collantes sous [data-motion="on"], pile simple sinon.

const FIRST_TOP_PX = 96;
const STEP_PX = 16;

export function StackCards({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-12 ${className ?? ""}`}>
      {Children.toArray(children).map((child, i) => (
        <div
          key={i}
          className="motion-stack-card"
          style={{ "--stack-top": `${FIRST_TOP_PX + i * STEP_PX}px` } as CSSProperties}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
