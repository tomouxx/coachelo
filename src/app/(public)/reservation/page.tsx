import Link from "next/link";
import { BookingAside } from "@/components/booking/BookingAside";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { bookableFamilies, findDiscoveryFormula } from "@/components/booking/families";
import { getClosedDays, HORIZON_DAYS } from "@/lib/booking/slots";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings } from "@/lib/settings/store";
import { addDays } from "@/lib/time/zurich";

// Réservation (specs/06 §6.5, specs/04 §5).

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ formule?: string | string[] }> }) {
  const [settings, catalog, params] = await Promise.all([getSettings(), getCatalog(), searchParams]);
  const today = catalog.pricing.today;
  const lastDay = addDays(today, HORIZON_DAYS);
  const closedDays = await getClosedDays(today, lastDay);
  const families = bookableFamilies(catalog.families);
  const raw = Array.isArray(params.formule) ? params.formule[0] : params.formule;
  const preselected = raw?.trim() ? raw.trim() : null;
  const accent = settings["booking.titleAccent"];

  return (
    <>
      <section className="bg-ink text-ivory">
        <div className="container-site py-20 text-center lg:py-28">
          <p className="type-label text-rose-light">Réservation</p>
          <h1 className="type-display accent-on-dark mt-4">
            {settings["booking.title"]}
            {accent && (
              <>
                {" "}
                <em>{accent}</em>
              </>
            )}
          </h1>
          {settings["booking.subtitle"] && (
            <p className="type-body-lg mx-auto mt-6 max-w-2xl text-ivory/80">{settings["booking.subtitle"]}</p>
          )}
        </div>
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

        <BookingAside settings={settings} discoveryFormulaId={findDiscoveryFormula(families)?.id ?? null} />
      </div>
    </>
  );
}
