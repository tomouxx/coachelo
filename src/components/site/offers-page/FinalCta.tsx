import Link from "next/link";
import { Backdrop } from "@/components/motion/Backdrop";
import { RevealBlock } from "@/components/motion/RevealBlock";

// Appel final sur fond sombre (specs/06 §6.1 bloc 6, §6.2 bloc 6).

export interface CtaLink {
  href: string;
  label: string;
}

export interface FinalCtaProps {
  title: string;
  primary: CtaLink;
  secondary?: CtaLink;
}

export function FinalCta({ title, primary, secondary }: FinalCtaProps) {
  return (
    <section aria-labelledby="appel-final-titre" className="relative overflow-hidden bg-ink py-24 text-ivory sm:py-32">
      <Backdrop tone="dark" />
      <RevealBlock from="scale" className="container-site relative" innerClassName="flex flex-col items-center gap-10 text-center">
        <h2 id="appel-final-titre" className="type-h2 max-w-3xl">
          {title}
        </h2>
        <div className="flex flex-wrap justify-center gap-4">
          <Link href={primary.href} className="btn-primary">
            {primary.label}
          </Link>
          {secondary && (
            <Link href={secondary.href} className="btn-secondary-dark">
              {secondary.label}
            </Link>
          )}
        </div>
      </RevealBlock>
    </section>
  );
}
