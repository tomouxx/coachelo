import Link from "next/link";
import type { FamilyView } from "@/lib/catalog/types";
import { familyHref } from "./model";

// Passerelle vers la famille Hybride (specs/06 §6.2 bloc 4) : carte d'accent rose.

export function HybridBridge({ family }: { family: FamilyView }) {
  return (
    <section aria-labelledby="passerelle-titre" className="bg-ivory py-16 sm:py-20">
      <div className="container-site">
        <div className="card flex flex-col gap-6 bg-rose p-8 text-ink sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 id="passerelle-titre" className="type-h3">
              Envie d&apos;aller plus loin ?
            </h2>
            {family.tagline && <p className="type-body-lg">{family.tagline}</p>}
          </div>
          <Link href={familyHref(family.slug)} className="btn shrink-0 bg-ivory text-ink hover:bg-nude">
            Découvrir l&apos;offre {family.name}
          </Link>
        </div>
      </div>
    </section>
  );
}
