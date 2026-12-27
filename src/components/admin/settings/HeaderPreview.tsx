// Aperçu de l'en-tête public avec les valeurs en cours de saisie
// (specs/05 §6, point 3). Reprend la disposition du `Header` de specs/06 §2.3,
// sans lien actif.

const NAV = ["Accueil", "Offres", "À propos", "Contact"];

export default function HeaderPreview({
  name,
  title,
  logo,
  blogEnabled,
}: {
  name: string;
  title: string;
  logo: { url: string } | null;
  blogEnabled: boolean;
}) {
  const nav = blogEnabled ? [...NAV, "Blog"] : NAV;
  return (
    <div className="rounded-field border border-line bg-ivory/80 px-4 py-3" aria-label="Aperçu de l'en-tête" role="group">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo.url} alt={name} className="h-10 w-auto max-w-[8rem] object-contain" />
          ) : (
            <span className="truncate font-display text-lg text-ink">{name || "Ton nom"}</span>
          )}
          {title && <span className="hidden truncate text-[0.65rem] uppercase tracking-[0.18em] text-taupe sm:inline">{title}</span>}
        </div>
        <span className="shrink-0 rounded-full bg-rose px-3 py-1 text-xs font-medium text-ink">Réserver</span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 text-xs text-ink">
        {nav.map((item, i) => (
          <li key={item} className={i === 0 ? "font-medium text-terracotta-deep" : undefined}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
