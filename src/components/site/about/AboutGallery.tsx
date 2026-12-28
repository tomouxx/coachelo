import { SiteImage } from "@/components/site/SiteImage";
import type { Settings } from "@/lib/settings/types";

// Galerie de quatre photos au plus, en défilement horizontal natif, rendue
// seulement si une image est renseignée (specs/06 §6.3, bloc 6).

const KEYS = ["about.gallery.image1", "about.gallery.image2", "about.gallery.image3", "about.gallery.image4"];

export function AboutGallery({ settings }: { settings: Settings }) {
  const ids = KEYS.map((k) => (settings[k] ?? "").trim()).filter(Boolean);
  if (ids.length === 0) return null;

  return (
    <section aria-labelledby="galerie" className="py-20 lg:py-28">
      <div className="container-site">
        <h2 id="galerie" className="type-h2">
          En images
        </h2>
      </div>
      <div role="region" aria-labelledby="galerie" tabIndex={0} className="container-site mt-10 overflow-x-auto pb-4">
        <ul className="flex snap-x snap-mandatory gap-6">
        {ids.map((id) => (
          <li key={id} className="w-[80%] shrink-0 snap-start sm:w-[45%] lg:w-[calc((100%-3rem)/3)]">
            <SiteImage mediaId={id} fallback="scene-light" className="aspect-[4/5] w-full rounded-card object-cover" />
          </li>
        ))}
        </ul>
      </div>
    </section>
  );
}
