import type { Metadata } from "next";
import { placeLabels } from "@/components/offers/actions";
import { FamilyTabs } from "@/components/offers/FamilyTabs";
import { CarteSection } from "@/components/site/offers-page/CarteSection";
import { Conditions } from "@/components/site/offers-page/Conditions";
import { FamilyChapter } from "@/components/site/offers-page/FamilyChapter";
import { FinalCta } from "@/components/site/offers-page/FinalCta";
import {
  anchorTabs,
  carteFamilies,
  launchNote,
  offerFamilies,
} from "@/components/site/offers-page/model";
import { OffersHero } from "@/components/site/offers-page/OffersHero";
import { metaDescription } from "@/components/site/seo";
import { discoveryHref } from "@/lib/catalog/bookable";
import { getCatalog } from "@/lib/catalog/queries";
import { getSettings, lines } from "@/lib/settings/store";

// Page Offres (specs/06 §6.1) : trois familles, liste à la carte, conditions.

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return { title: "Offres", description: metaDescription(settings["offers.hero.subtitle"]) };
}

export default async function Page() {
  const [settings, catalog] = await Promise.all([getSettings(), getCatalog()]);
  const { pricing } = catalog;
  const families = offerFamilies(catalog.families);
  const places = placeLabels(settings);
  const carteTitle = settings["offers.carte.title"] ?? "";

  return (
    <>
      <OffersHero
        eyebrow={settings["offers.hero.eyebrow"] ?? ""}
        title={settings["offers.hero.title"] ?? ""}
        titleAccent={settings["offers.hero.titleAccent"] ?? ""}
        subtitle={settings["offers.hero.subtitle"] ?? ""}
      />

      <FamilyTabs items={anchorTabs(catalog.families, carteTitle)} />

      {families.map((family) => (
        <FamilyChapter
          key={family.id}
          family={family}
          pricing={pricing}
          places={places}
          launchNote={launchNote(settings["offers.launchNote"] ?? "", family, pricing)}
        />
      ))}

      <CarteSection
        title={carteTitle}
        text={settings["offers.carte.text"] ?? ""}
        families={carteFamilies(catalog.families)}
        pricing={pricing}
      />

      <Conditions title={settings["offers.conditions.title"] ?? ""} items={lines(settings, "offers.conditions.items")} />

      <FinalCta
        title={settings["offers.cta.title"] ?? ""}
        primary={{ href: discoveryHref(catalog.families), label: settings["offers.cta.button"] ?? "" }}
      />
    </>
  );
}
