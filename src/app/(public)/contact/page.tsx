import type { Metadata } from "next";
import Link from "next/link";
import { Backdrop } from "@/components/motion/Backdrop";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { contactLinks } from "@/components/site/contact-links";
import { ContactForm, ContactMap } from "@/components/site/ContactForm";
import { ContactLinkText } from "@/components/site/ContactLinkText";
import { initialTopic, mapEmbedUrl } from "@/components/site/page-links";
import { metaDescription } from "@/components/site/seo";
import { AccentTitle } from "@/components/site/AccentTitle";
import { discoveryHref, withDiscoveryTopic } from "@/lib/catalog/bookable";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings, lines } from "@/lib/settings/store";

// Contact : formulaire, appel découverte, coordonnées et carte au clic
// (specs/06 §6.4).

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return { title: "Contact", description: metaDescription(settings["contactPage.intro"]) };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [settings, catalog, params] = await Promise.all([getSettings(), getCatalog(), searchParams]);
  const topics = withDiscoveryTopic(lines(settings, "contactPage.topics"));
  const topic = initialTopic(topics, params.sujet);
  const contacts = contactLinks(settings);
  const map = mapEmbedUrl(settings);
  const email = settings["contact.email"]?.trim() ?? "";

  return (
    <>
      <section className="relative overflow-hidden">
        <Backdrop />
        <Parallax speed={-0.08} className="container-site relative pb-12 pt-16 lg:pb-16 lg:pt-24">
        <h1 className="type-display accent-on-light">
          <AccentTitle title={settings["contactPage.title"] ?? ""} accent={settings["contactPage.titleAccent"] ?? ""} />
        </h1>
        {settings["contactPage.intro"] && (
          <p className="type-body-lg text-long mt-6 text-taupe">{settings["contactPage.intro"]}</p>
        )}
        </Parallax>
      </section>

      <div className="container-site grid gap-8 pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
        <RevealBlock from="left">
          <h2 id="ecrire" className="sr-only scroll-mt-28">
            Écris-moi
          </h2>
          <ContactForm
            key={topic}
            topics={topics}
            initialTopic={topic}
            successText={settings["contactPage.successText"]}
          />
          {email && (
            <noscript>
              <p className="type-body mt-6">
                Sans JavaScript, écris-moi directement à{" "}
                <a href={`mailto:${email}`} className="text-terracotta-deep underline underline-offset-2">
                  {email}
                </a>
                .
              </p>
            </noscript>
          )}
        </RevealBlock>

        <RevealBlock from="right">
        <aside className="flex flex-col gap-8">
          <section className="rounded-card bg-ink p-8 text-ivory shadow-card [&_*:focus-visible]:outline-rose-light">
            <h2 className="type-h4">{settings["contactPage.discoveryTitle"]}</h2>
            {settings["contactPage.discoveryText"] && (
              <p className="type-body mt-4 text-ivory/80">{settings["contactPage.discoveryText"]}</p>
            )}
            <Link href={discoveryHref(catalog.families)} className="btn-primary mt-6 w-full">
              {settings["contactPage.discoveryCta"]}
            </Link>
          </section>

          {contacts.length > 0 && (
            <section className="rounded-card border border-line bg-ivory p-8">
              <h2 className="type-h4">Coordonnées</h2>
              <ul className="mt-6 space-y-3">
                {contacts.map((c) => (
                  <li key={c.kind} className="type-body">
                    <ContactLinkText link={c} linkClassName="text-terracotta-deep underline-offset-2 hover:underline" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {map && <ContactMap src={map} />}
        </aside>
        </RevealBlock>
      </div>
    </>
  );
}
