import type { DisplayPrice } from "@/lib/catalog/pricing";
import { formatDay } from "@/lib/time/zurich";

// Prix déjà calculé par currentPrice (specs/03 §3, RA-05, RA-06, RA-12).
// Le composant n'en choisit aucun : il écrit ce qu'il reçoit.

export interface PriceTagProps {
  price: DisplayPrice;
  size?: "lg" | "sm";
  tone?: "light" | "dark";
  /** Mention « Tarif de lancement jusqu'au … » sous un prix barré. */
  showLaunchNote?: boolean;
  className?: string;
}

const TONES = {
  light: { amount: "text-terracotta-deep", muted: "text-ink/80" },
  dark: { amount: "text-rose-light", muted: "text-ivory/80" },
};

export function PriceTag({ price, size = "lg", tone = "light", showLaunchNote = true, className }: PriceTagProps) {
  const colors = TONES[tone];
  // Chiffres alignés : les chiffres elzéviriens de la police de titre font lire « 1200 » comme « I200 ».
  const amountClass = size === "lg" ? "type-h3 lining-nums" : "font-display text-xl lining-nums";

  return (
    <div className={className}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={`${amountClass} ${colors.amount}`}>{price.text}</span>
        {price.unit && <span className={`type-small ${colors.muted}`}>{price.unit}</span>}
        {price.strikeText && (
          <span className={`type-small ${colors.muted}`}>
            <span className="sr-only">au lieu de </span>
            <s>{price.strikeText}</s>
          </span>
        )}
      </p>
      {showLaunchNote && price.strikeText && price.launchUntil && (
        <p className={`type-small mt-1 ${colors.muted}`}>
          Tarif de lancement jusqu&apos;au {formatDay(price.launchUntil, "short")}
        </p>
      )}
    </div>
  );
}
