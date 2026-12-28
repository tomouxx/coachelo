import type { ReactNode } from "react";
import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { RichText } from "@/lib/richtext/render";

// Gabarit des pages légales : un titre puis le texte riche du réglage, dans
// une colonne de 68 caractères (specs/06 §6.6). Les titres du texte sont des
// <h2>, sous le <h1> de la page (specs/06 §9). Halos en parallaxe derrière le
// titre, qui glisse en contre-mouvement, et texte qui monte à son entrée.

const TEXT_CLASS = [
  "text-long",
  "[&_h2]:type-h4 [&_h2]:mb-3 [&_h2]:mt-10",
  "[&_p]:my-4",
  "[&_ul]:my-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6",
  "[&_ol]:my-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6",
  "[&_a]:text-terracotta-deep [&_a]:underline [&_a]:underline-offset-2",
].join(" ");

export function LegalPage({ title, raw, children }: { title: string; raw: string; children?: ReactNode }) {
  return (
    <article className="relative overflow-hidden">
      <Backdrop />
      <div className="container-site relative pb-24 pt-16 lg:pt-24">
        <div className="max-w-[68ch]">
          <Parallax speed={-0.08}>
            <h1 className="type-h2">{title}</h1>
            {children}
          </Parallax>
          <RevealBlock start={0.98}>
            <RichText raw={raw} headingLevel={2} className={`mt-10 ${TEXT_CLASS}`} />
          </RevealBlock>
        </div>
      </div>
    </article>
  );
}
