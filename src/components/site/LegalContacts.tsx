import { contactLinks } from "@/components/site/contact-links";
import { ContactLinkText } from "@/components/site/ContactLinkText";
import type { Settings } from "@/lib/settings/types";

// Bloc « Coordonnées » des pages légales (specs/06 §6.6, specs/09 T8.4) : le
// nom de l'éditrice (`brand.name`) puis ses coordonnées (`contact.*`), lus
// dans les réglages et jamais écrits dans le texte légal.

export function LegalContacts({ settings }: { settings: Settings }) {
  const name = (settings["brand.name"] ?? "").trim();
  const contacts = contactLinks(settings);
  if (!name && contacts.length === 0) return null;
  return (
    <section aria-labelledby="coordonnees" className="card mt-10 p-6 sm:p-8">
      <h2 id="coordonnees" className="type-label text-terracotta-deep">
        Coordonnées
      </h2>
      <ul className="mt-4 space-y-2">
        {name && <li className="font-medium text-ink">{name}</li>}
        {contacts.map((c) => (
          <li key={c.kind}>
            <ContactLinkText link={c} linkClassName="text-terracotta-deep underline-offset-2 hover:underline" />
          </li>
        ))}
      </ul>
    </section>
  );
}
