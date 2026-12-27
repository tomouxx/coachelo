import { AtSign, Clock, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { contactLinks, type ContactLink } from "@/components/site/contact-links";
import type { Settings } from "@/lib/settings/types";

// Sous le parcours (specs/06 §6.5) : carte de l'appel découverte et coordonnées.

const ICONS: Record<ContactLink["kind"], typeof MapPin> = {
  address: MapPin,
  email: Mail,
  phone: Phone,
  instagram: AtSign,
  hours: Clock,
};

export interface BookingAsideProps {
  settings: Settings;
  discoveryFormulaId: string | null;
}

export function BookingAside({ settings, discoveryFormulaId }: BookingAsideProps) {
  const contacts = contactLinks(settings);
  const title = settings["contactPage.discoveryTitle"] ?? "";
  const text = settings["contactPage.discoveryText"] ?? "";
  const cta = settings["contactPage.discoveryCta"] ?? "";

  return (
    <section
      aria-labelledby="appel-decouverte"
      className="grid gap-10 rounded-card bg-ink p-8 text-ivory sm:p-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] [&_*:focus-visible]:outline-rose-light"
    >
      <div>
        <p className="type-label text-rose-light">Premier échange</p>
        <h2 id="appel-decouverte" className="type-h3 mt-3">
          {title}
        </h2>
        {text && <p className="type-body mt-4 max-w-xl text-ivory/80">{text}</p>}
        {discoveryFormulaId && cta && (
          <Link href={`/reservation?formule=${encodeURIComponent(discoveryFormulaId)}`} className="btn-primary mt-8">
            {cta}
          </Link>
        )}
      </div>

      {contacts.length > 0 && (
        <ul className="space-y-5 lg:border-l lg:border-ivory/20 lg:pl-10">
          {contacts.map((c) => {
            const Icon = ICONS[c.kind];
            return (
              <li key={c.kind} className="type-body flex items-start gap-3">
                <Icon aria-hidden="true" size={20} className="mt-1 shrink-0 text-rose-light" />
                {c.href ? (
                  <a
                    href={c.href}
                    className="text-ivory transition-colors hover:text-rose-light"
                    {...(c.kind === "instagram" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    {c.label}
                  </a>
                ) : (
                  <span className="whitespace-pre-line">{c.label}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
