import type { TestimonialItem } from "./content";
import { Eyebrow } from "./parts";

// Scène 7, témoignages (specs/06 §5, règle 3) : une citation par écran sous
// [data-motion="on"], sans rappel de mouvement. La page décide si la scène
// est rendue (showTestimonials).

export function TestimonialsScene({ eyebrow, items }: { eyebrow: string; items: TestimonialItem[] }) {
  return (
    <section id="temoignages" className="bg-nude text-ink">
      <div className="container-site pt-24 text-center">
        <Eyebrow>{eyebrow}</Eyebrow>
      </div>
      {items.map((t) => (
        <figure
          key={t.id}
          className="container-site flex flex-col items-center justify-center py-16 text-center [[data-motion=on]_&]:min-h-screen"
        >
          <h2 className="type-h2 max-w-4xl italic">« {t.quote} »</h2>
          <figcaption className="type-label mt-8 text-ink/80">
            {t.program ? `${t.name} · ${t.program}` : t.name}
          </figcaption>
        </figure>
      ))}
      <div className="pb-8" />
    </section>
  );
}
