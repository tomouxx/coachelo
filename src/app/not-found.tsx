import Link from "next/link";
import { getSettings } from "@/lib/settings/store";

// Page 404, avec les seuls jetons de la charte (specs/06 §6.7, US-41).

export const metadata = { title: "Page introuvable" };

export default async function NotFound() {
  const s = await getSettings();
  return (
    <main id="contenu" className="flex min-h-screen items-center justify-center bg-ivory px-4 py-16">
      <div className="max-w-xl text-center">
        <Link href="/" className="font-display text-2xl text-ink">
          {s["brand.name"]}
        </Link>
        <p className="type-display mt-10 text-terracotta-deep">404</p>
        <h1 className="type-h3 mt-4">Page introuvable</h1>
        <p className="type-body-lg mt-4 text-taupe">
          La page que tu cherches n&apos;existe pas ou a été déplacée.
        </p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="btn-primary">
            Retour à l&apos;accueil
          </Link>
          <Link href="/contact" className="btn-secondary-light">
            Me contacter
          </Link>
        </div>
      </div>
    </main>
  );
}
