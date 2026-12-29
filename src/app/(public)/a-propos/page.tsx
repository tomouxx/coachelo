import Link from "next/link";
import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { AboutGallery } from "@/components/site/about/AboutGallery";
import { AboutTimeline } from "@/components/site/about/AboutTimeline";
import { AccentTitle } from "@/components/site/AccentTitle";
import { discoveryHref } from "@/lib/catalog/bookable";
import { settingPhoto } from "@/components/site/photos";
import { SiteImage } from "@/components/site/SiteImage";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings, lines } from "@/lib/settings/store";

// À propos : parcours d'Élodie (specs/06 §6.3).

export const dynamic = "force-dynamic";
export const metadata = { title: "À propos" };

const VALUES = [1, 2, 3] as const;

export default async function Page() {
  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);
  const credentials = lines(settings, "about.credentials");
  const values = VALUES.map((n) => ({
    n,
    title: settings[`about.values.title${n}`] ?? "",
    text: settings[`about.values.text${n}`] ?? "",
  })).filter((v) => v.title || v.text);

  return (
    <>
      <section className="container-site grid items-center gap-12 pb-20 pt-16 lg:grid-cols-2 lg:gap-16 lg:pb-28 lg:pt-24">
        <Parallax speed={-0.08}>
          {settings["about.hero.eyebrow"] && (
            <p className="type-label text-terracotta-deep">{settings["about.hero.eyebrow"]}</p>
          )}
          <h1 className="type-display accent-on-light mt-4">
            <AccentTitle title={settings["about.hero.title"] ?? ""} accent={settings["about.hero.titleAccent"] ?? ""} />
          </h1>
        </Parallax>
        <div className="overflow-hidden rounded-card shadow-card">
          <Parallax speed={0.08}>
            <SiteImage
              mediaId={settings["about.hero.image"]}
              fallback="portrait"
              photo={settingPhoto("about.hero.image")}
              priority
              className="aspect-[3/4] w-full scale-110 object-cover"
            />
          </Parallax>
        </div>
      </section>

      <AboutTimeline settings={settings} />

      {settings["about.quote"] && (
        <section className="relative overflow-hidden bg-ink py-24 text-ivory lg:py-40">
          <Backdrop tone="dark" />
          <figure className="container-site relative text-center">
            <blockquote className="type-h2 mx-auto max-w-4xl">
              <p>« {settings["about.quote"]} »</p>
            </blockquote>
          </figure>
        </section>
      )}

      {values.length > 0 && (
        <section aria-labelledby="valeurs" className="container-site py-20 lg:py-32">
          <h2 id="valeurs" className="type-h2">
            Mes valeurs
          </h2>
          <ol className="mt-12 grid gap-12 md:grid-cols-3 lg:mt-16">
            {values.map((v, i) => (
              <li key={v.n}>
                <RevealBlock start={0.94 - i * 0.06}>
                  <p className="type-h2 text-terracotta-deep" aria-hidden="true">
                    {String(v.n).padStart(2, "0")}
                  </p>
                  <h3 className="type-h4 mt-4">{v.title}</h3>
                  {v.text && <p className="type-body mt-3 text-taupe">{v.text}</p>}
                </RevealBlock>
              </li>
            ))}
          </ol>
        </section>
      )}

      {credentials.length > 0 && (
        <section aria-labelledby="diplomes" className="bg-nude py-20 lg:py-28">
          <div className="container-site max-w-4xl">
            <h2 id="diplomes" className="type-h2">
              Diplômes et formations
            </h2>
            <ul className="mt-10 divide-y divide-line border-y border-line">
              {credentials.map((c, i) => (
                <li key={c} className="type-h4 py-6">
                  <RevealBlock from={i % 2 === 0 ? "left" : "right"}>{c}</RevealBlock>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <AboutGallery settings={settings} />

      <section aria-labelledby="rencontre" className="bg-nude py-24 text-center lg:py-32">
        <RevealBlock from="scale" className="container-site">
          <h2 id="rencontre" className="type-h2">
            {settings["about.cta.title"]}
          </h2>
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href={discoveryHref(catalog.families)} className="btn-primary">
              Appel découverte offert
            </Link>
            <Link href="/offres" className="btn-secondary-light">
              Voir les offres
            </Link>
          </div>
        </RevealBlock>
      </section>
    </>
  );
}
