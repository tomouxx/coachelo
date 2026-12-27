// Hero court de /offres sur fond ivoire (specs/06 §6.1 bloc 1, réglages offers.hero.*).

export interface OffersHeroProps {
  eyebrow: string;
  title: string;
  titleAccent: string;
  subtitle: string;
}

export function OffersHero({ eyebrow, title, titleAccent, subtitle }: OffersHeroProps) {
  return (
    <section className="bg-ivory pb-16 pt-20 sm:pb-20 sm:pt-28">
      <div className="container-site flex flex-col items-center gap-6 text-center">
        {eyebrow && <p className="type-label text-terracotta-deep">{eyebrow}</p>}
        <h1 className="type-display accent-on-light">
          {title}
          {titleAccent && (
            <>
              {" "}
              <em>{titleAccent}</em>
            </>
          )}
        </h1>
        {subtitle && <p className="type-body-lg max-w-2xl text-taupe">{subtitle}</p>}
      </div>
    </section>
  );
}
