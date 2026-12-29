import { ExternalLink } from "lucide-react";

// Titre d'une partie d'un onglet de réglages, avec le lien vers l'endroit du
// site qu'elle règle (specs/05 §6).

export default function SectionTitle({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
      <h2 className="type-h4 text-ink">{title}</h2>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-terracotta-deep underline-offset-4 hover:underline"
        >
          Voir sur le site
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only"> : {title} (nouvel onglet)</span>
        </a>
      )}
    </div>
  );
}
