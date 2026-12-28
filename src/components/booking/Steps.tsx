// Fil des étapes du parcours (specs/04 §5) : quatre étapes pour un créneau,
// deux pour une demande.

export type Step = "formula" | "day" | "slot" | "details";

export interface StepsProps {
  steps: Step[];
  current: Step;
  labels: Record<Step, string>;
}

export function Steps({ steps, current, labels }: StepsProps) {
  const currentIndex = steps.indexOf(current);
  return (
    <ol aria-label="Étapes de la réservation" className="flex flex-wrap gap-x-6 gap-y-3 border-b border-line pb-5">
      {steps.map((step, i) => {
        const reached = i <= currentIndex;
        return (
          <li
            key={step}
            aria-current={step === current ? "step" : undefined}
            className={`type-small flex items-center gap-2 ${reached ? "text-ink" : "text-taupe"}`}
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                reached ? "bg-rose text-ink" : "border border-line"
              }`}
            >
              {i + 1}
            </span>
            {labels[step]}
          </li>
        );
      })}
    </ol>
  );
}
