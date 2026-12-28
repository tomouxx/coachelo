import Link from "next/link";
import { PublicShell } from "@/components/site/PublicShell";

// Page 404 (specs/06 §6.7, US-41), dans le gabarit public. Rendue par le
// serveur pour les adresses sans route, dont les familles inconnues que
// next.config.mjs réécrit. Après un notFound() levé par une page, Next.js 16.5
// ne la rend qu'après exécution du JavaScript (specs/journal.md).

export const metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <PublicShell>
      <section className="flex min-h-[70vh] items-center justify-center bg-ivory px-4 py-16">
        <div className="max-w-xl text-center">
          <p className="type-display text-terracotta-deep">404</p>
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
      </section>
    </PublicShell>
  );
}
