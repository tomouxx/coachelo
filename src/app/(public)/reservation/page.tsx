import type { Metadata } from "next";
import Link from "next/link";
import { Parallax } from "@/components/motion/Parallax";
import { RevealBlock } from "@/components/motion/RevealBlock";
import { INHERITED_IMAGE, settingPhoto } from "@/components/site/photos";
import { SiteImage } from "@/components/site/SiteImage";
import { BookingAside } from "@/components/booking/BookingAside";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { AccentTitle } from "@/components/site/AccentTitle";
import { metaDescription } from "@/components/site/seo";
import { getClosedDays, HORIZON_DAYS } from "@/lib/booking/slots";
import { bookableFamilies, findDiscoveryFormula } from "@/lib/catalog/bookable";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings/store";
import { addDays } from "@/lib/time/zurich";

// Réservation (specs/06 §6.5, specs/04 §5).

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return { title: "Réservation", description: metaDescription(settings["booking.subtitle"]) };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ formule?: string | string[] }> }) {
  const [settings, catalog, params] = await Promise.all([getSettings(), getCatalog(), searchParams]);
  const today = catalog.pricing.today;
  const lastDay = addDays(today, HORIZON_DAYS);
  const closedDays = await getClosedDays(today, lastDay);
  const families = bookableFamilies(catalog.families);
  const raw = Array.isArray(params.formule) ? params.formule[0] : params.formule;
  const preselected = raw?.trim() ? raw.trim() : null;

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-ivory">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[15%] h-[130%]">
          <Parallax speed={0.14} className="h-full w-full">
            <SiteImage mediaId={settings["booking.image"] || settings[INHERITED_IMAGE["booking.image"].from]} fallback="scene-dark" photo={settingPhoto("booking.image")} alt="" priority className="h-full w-full object-cover opacity-25" />
          </Parallax>
        </div>
        <Parallax speed={-0.08} className="container-site relative py-20 text-center lg:py-28">
          <p className="type-label text-rose-light">Réservation</p>
          <h1 className="type-display accent-on-dark mt-4">
            <AccentTitle title={settings["booking.title"] ?? ""} accent={settings["booking.titleAccent"] ?? ""} />
          </h1>
          {settings["booking.subtitle"] && (
            <p className="type-body-lg mx-auto mt-6 max-w-2xl text-ivory/80">{settings["booking.subtitle"]}</p>
          )}
        </Parallax>
      </section>

      <div className="container-site space-y-16 py-16 lg:space-y-20 lg:py-24">
        <noscript>
          <p className="type-body rounded-card bg-nude p-6 text-ink">
            La réservation en ligne demande JavaScript. Tu peux aussi{" "}
            <Link href="/contact" className="text-terracotta-deep underline">
              m&apos;écrire depuis la page contact
            </Link>
            .
          </p>
        </noscript>

        <BookingFlow
          key={preselected ?? ""}
          families={families}
          preselectedFormulaId={preselected}
          calendar={{ today, lastDay, closedDays }}
          pricing={catalog.pricing}
          contactEmail={(settings["contact.email"] ?? "").trim()}
          texts={{
            slotNote: settings["booking.slotNote"] ?? "",
            requestNote: settings["booking.requestNote"] ?? "",
            successTitle: settings["booking.successTitle"] ?? "",
            successText: settings["booking.successText"] ?? "",
          }}
        />

        <RevealBlock from="scale">
          <BookingAside settings={settings} discoveryFormulaId={findDiscoveryFormula(families)?.id ?? null} />
        </RevealBlock>
      </div>
    </>
  );
}
