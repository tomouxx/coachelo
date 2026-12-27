import type { ReactNode } from "react";
import { RichText } from "@/lib/richtext/render";

// Gabarit des pages légales : un titre puis le texte riche du réglage, dans
// une colonne de 68 caractères (specs/06 §6.6).

const TEXT_CLASS = [
  "text-long",
  "[&_h3]:type-h4 [&_h3]:mb-3 [&_h3]:mt-10",
  "[&_p]:my-4",
  "[&_ul]:my-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6",
  "[&_ol]:my-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6",
  "[&_a]:text-terracotta-deep [&_a]:underline [&_a]:underline-offset-2",
].join(" ");

export function LegalPage({ title, raw, children }: { title: string; raw: string; children?: ReactNode }) {
  return (
    <article className="container-site pb-24 pt-16 lg:pt-24">
      <div className="max-w-[68ch]">
        <h1 className="type-h2">{title}</h1>
        {children}
        <RichText raw={raw} className={`mt-10 ${TEXT_CLASS}`} />
      </div>
    </article>
  );
}
