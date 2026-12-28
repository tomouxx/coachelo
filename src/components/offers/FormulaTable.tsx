import Link from "next/link";
import { currentPrice } from "@/lib/catalog/pricing";
import type { FormulaView, PricingContext } from "@/lib/catalog/types";
import { formulaAction, type ActionStyle } from "./actions";
import { PriceTag } from "./PriceTag";

// Liste des formules : libellé, détail, prix et action par ligne
// (specs/03 §3, RA-03, RA-04, RA-07 ; specs/06 §6.2).

export interface FormulaTableProps {
  formulas: FormulaView[];
  pricing: PricingContext;
  /** Repliée dans un <details> « Toutes les formules (n) », rien sous deux formules (RA-03). */
  collapsible?: boolean;
  actions?: ActionStyle;
  tone?: "light" | "dark";
  className?: string;
}

export function FormulaTable({
  formulas,
  pricing,
  collapsible = false,
  actions = "choose",
  tone = "light",
  className,
}: FormulaTableProps) {
  if (formulas.length === 0) return null;
  if (collapsible && formulas.length < 2) return null;

  const dark = tone === "dark";
  const rows = (
    <ul className={`divide-y ${dark ? "divide-ivory/15" : "divide-line"}`}>
      {formulas.map((f) => {
        const action = formulaAction(f, actions);
        return (
          <li key={f.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{f.label}</p>
              {f.detail && <p className={`type-small ${dark ? "text-ivory/80" : "text-ink/80"}`}>{f.detail}</p>}
            </div>
            <PriceTag price={currentPrice(f, pricing)} size="sm" tone={tone} showLaunchNote={false} className="sm:text-right" />
            {action && (
              <Link
                href={action.href}
                className={`${dark ? "btn-secondary-dark" : "btn-secondary-light"} shrink-0 self-start sm:self-auto`}
              >
                {action.label}
                <span className="sr-only"> : {f.label}</span>
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );

  if (!collapsible) return <div className={className}>{rows}</div>;

  return (
    <details className={`group ${className ?? ""}`}>
      <summary className="type-label flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        Toutes les formules ({formulas.length})
        <span aria-hidden="true" className="text-lg transition-transform duration-200 group-open:rotate-45">
          +
        </span>
      </summary>
      {rows}
    </details>
  );
}
