import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { lines } from "@/lib/settings/store";
import type { Settings } from "@/lib/settings/types";
import { settingPhoto } from "../photos";
import { SiteImage } from "../SiteImage";
import { Eyebrow, Paragraphs } from "./parts";

// Scène 6, à propos (specs/06 §5) : portrait et texte en parallaxe opposée.

export function AboutScene({ s }: { s: Settings }) {
  const credentials = lines(s, "home.about.credentials");
  return (
    <section id="a-propos" className="overflow-hidden bg-ivory py-24 text-ink lg:py-32">
      <div className="container-site grid items-center gap-12 md:grid-cols-[5fr_7fr] lg:gap-20">
        <RevealBlock from="left" className="mx-auto w-full max-w-md">
        <Parallax speed={0.08}>
          <SiteImage
            mediaId={s["home.about.image"]}
            fallback="portrait"
            photo={settingPhoto("home.about.image")}
            className="aspect-[3/4] w-full rounded-card bg-nude object-cover shadow-card"
          />
        </Parallax>
        </RevealBlock>
        <RevealBlock from="right">
        <Parallax speed={-0.05}>
          <Eyebrow>{s["home.about.eyebrow"]}</Eyebrow>
          <h2 className="type-h2 mt-4">{s["home.about.title"]}</h2>
          <div className="type-body-lg mt-6 space-y-4">
            <Paragraphs text={s["home.about.text"] ?? ""} className="text-long" />
          </div>
          {credentials.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-3" aria-label="Diplômes et certifications">
              {credentials.map((c) => (
                <li key={c} className="type-label rounded-full bg-sage px-4 py-2 text-ink">
                  {c}
                </li>
              ))}
            </ul>
          )}
          {s["home.about.linkLabel"] && (
            <Link
              href="/a-propos"
              className="mt-8 inline-flex min-h-12 items-center gap-2 text-terracotta-deep underline-offset-4 hover:underline"
            >
              {s["home.about.linkLabel"]}
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </Parallax>
        </RevealBlock>
      </div>
    </section>
  );
}
