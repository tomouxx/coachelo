import Link from "next/link";
import { getEnv } from "@/lib/env";

// Mention d'audience du pied de page (specs/07 §7.1) : une phrase liée à la
// politique de confidentialité, rendue seulement avec Plausible.

export function CookieNotice() {
  if (!getEnv().PLAUSIBLE_DOMAIN) return null;
  return (
    <p className="type-small text-ivory/80">
      Ce site mesure son audience sans cookie.{" "}
      <Link href="/confidentialite" className="underline underline-offset-2 hover:text-rose-light">
        En savoir plus
      </Link>
    </p>
  );
}
