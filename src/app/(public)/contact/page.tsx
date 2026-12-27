import Link from "next/link";
import { contactLinks } from "@/components/site/contact-links";
import { ContactForm, ContactMap } from "@/components/site/ContactForm";
import { initialTopic, mapEmbedUrl } from "@/components/site/page-links";
import { AccentTitle } from "@/components/site/AccentTitle";
import { discoveryHref } from "@/lib/catalog/bookable";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings, lines } from "@/lib/settings/store";

// Contact : formulaire, appel découverte, coordonnées et carte au clic
// (specs/06 §6.4).

export const dynamic = "force-dynamic";
export const metadata = { title: "Contact" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [settings, catalog, params] = await Promise.all([getSettings(), getCatalog(), searchParams]);
  const topics = lines(settings, "contactPage.topics");
  const contacts = contactLinks(settings);
  const map = mapEmbedUrl(settings);
  const email = settings["contact.email"]?.trim() ?? "";

  return (
    <>
      <section className="container-site pb-12 pt-16 lg:pb-16 lg:pt-24">
        <h1 className="type-display accent-on-light">
          <AccentTitle title={settings["contactPage.title"] ?? ""} accent={settings["contactPage.titleAccent"] ?? ""} />
        </h1>
        {settings["contactPage.intro"] && (
          <p className="type-body-lg text-long mt-6 text-taupe">{settings["contactPage.intro"]}</p>
        )}
      </section>

      <div className="container-site grid gap-8 pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
        <div>
          <h2 className="sr-only">Écris-moi</h2>
          <ContactForm
            topics={topics}
            initialTopic={initialTopic(topics, params.sujet)}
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
        </div>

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
                    {c.href ? (
                      <a
                        href={c.href}
                        className="text-terracotta-deep underline-offset-2 hover:underline"
                        {...(c.kind === "instagram" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      >
                        {c.label}
                      </a>
                    ) : (
                      c.label
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {map && <ContactMap src={map} />}
        </aside>
      </div>
    </>
  );
}
