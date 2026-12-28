import Link from "next/link";
import { flag, getSettings } from "@/lib/settings/store";
import { todayInZurich } from "@/lib/time/zurich";
import { contactLinks } from "./contact-links";
import { ContactLinkText } from "./ContactLinkText";
import { CookieNotice } from "./CookieNotice";
import { BrandMark } from "./BrandMark";
import { buildNav } from "./nav";
import { NewsletterForm } from "./NewsletterForm";
import { SiteImage } from "./SiteImage";

// Pied de page sur fond brun chaud, avec le logo ou le monogramme (specs/06 §2.4).

const LEGAL = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/cgv", label: "CGV" },
];

const linkClass = "text-ivory/80 transition-colors hover:text-rose-light";

export async function Footer() {
  const s = await getSettings();
  const nav = [...buildNav(s), { href: "/reservation", label: "Réservation" }];
  const contacts = contactLinks(s);
  const newsletter = flag(s, "feature.newsletter");
  const year = todayInZurich().slice(0, 4);
  // Même image que l'en-tête : le logo téléversé dans Identité, sinon le monogramme du dépôt.
  const logo = s["brand.logo"].trim();

  return (
    <footer className="bg-ink text-ivory [&_*:focus-visible]:outline-rose-light">
      <div className="container-site grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
        <div className="space-y-3">
          {logo ? (
            <SiteImage mediaId={logo} fallback="portrait" alt="" className="mb-5 h-16 w-auto" />
          ) : (
            <BrandMark className="mb-5 h-16" />
          )}
          <p className="font-display text-2xl">{s["brand.name"]}</p>
          {s["brand.title"] && <p className="type-label text-rose-light">{s["brand.title"]}</p>}
          {s["brand.credential"] && <p className="type-small text-ivory/80">{s["brand.credential"]}</p>}
        </div>

        <nav aria-label="Pied de page">
          <h2 className="type-label mb-4 text-rose-light">Navigation</h2>
          <ul className="space-y-1">
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={`${linkClass} inline-flex min-h-12 items-center sm:min-h-0 sm:py-1`}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {contacts.length > 0 && (
          <div>
            <h2 className="type-label mb-4 text-rose-light">Contact</h2>
            <ul className="space-y-2">
              {contacts.map((c) => (
                <li key={c.kind} className="type-small">
                  <ContactLinkText link={c} linkClassName={linkClass} textClassName="text-ivory/80" />
                </li>
              ))}
            </ul>
          </div>
        )}

        {newsletter && (
          <div>
            <h2 className="type-label mb-4 text-rose-light">Newsletter</h2>
            <NewsletterForm />
          </div>
        )}
      </div>

      <div className="border-t border-ivory/15">
        <div className="container-site flex flex-col gap-4 py-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2">
            <p className="type-small text-ivory/80">
              © {year} {s["brand.name"]}
            </p>
            <CookieNotice />
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={`type-small ${linkClass}`}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
