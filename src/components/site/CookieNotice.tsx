import Link from "next/link";

// Mention d'audience du pied de page (specs/07 §7.1) : une phrase liée à la
// politique de confidentialité. Le site compte ses visites lui-même.

export function CookieNotice() {
  return (
    <p className="type-small text-ivory/80">
      Ce site mesure son audience sans cookie.{" "}
      <Link href="/confidentialite" className="underline underline-offset-2 hover:text-rose-light">
        En savoir plus
      </Link>
    </p>
  );
}
