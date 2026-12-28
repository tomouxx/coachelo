import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { placeLabels } from "@/components/offers/actions";
import { FamilyTabs } from "@/components/offers/FamilyTabs";
import { Conditions } from "@/components/site/offers-page/Conditions";
import { FamilyHero } from "@/components/site/offers-page/FamilyHero";
import { FinalCta } from "@/components/site/offers-page/FinalCta";
import { HybridBridge } from "@/components/site/offers-page/HybridBridge";
import { bridgeFamily, familyHref, pageTabs } from "@/components/site/offers-page/model";
import { OfferScene } from "@/components/site/offers-page/OfferScene";
import { discoveryHref } from "@/lib/catalog/bookable";
import { getCatalog, getFamilyBySlug } from "@/lib/catalog/queries";
import type { FamilyView } from "@/lib/catalog/types";
import { getSettings, lines } from "@/lib/settings/store";

// Détail d'une famille (specs/06 §6.2). Seules les familles de type FAMILY
// visibles ont une page (specs/06 §1, règle 1).

export const dynamic = "force-dynamic";

interface FamilyPageProps {
  params: Promise<{ famille: string }>;
}

async function loadFamily(slug: string): Promise<FamilyView> {
  const family = await getFamilyBySlug(slug);
  if (!family || family.kind !== "FAMILY") notFound();
  return family;
}

export async function generateMetadata({ params }: FamilyPageProps): Promise<Metadata> {
  const family = await loadFamily((await params).famille);
  return { title: `Offres ${family.name}`, description: family.tagline || undefined };
}

export default async function Page({ params }: FamilyPageProps) {
  const { famille } = await params;
  const [settings, catalog, family] = await Promise.all([getSettings(), getCatalog(), loadFamily(famille)]);
  const { pricing } = catalog;
  const places = placeLabels(settings);
  const bridge = bridgeFamily(family, catalog.families);

  return (
    <>
      <FamilyHero family={family} />

      <FamilyTabs items={pageTabs(catalog.families)} current={familyHref(family.slug)} />

      {family.offers.map((offer, index) => (
        <OfferScene key={offer.id} offer={offer} index={index} pricing={pricing} places={places} />
      ))}

      {bridge && <HybridBridge family={bridge} />}

      <Conditions title={settings["offers.conditions.title"] ?? ""} items={lines(settings, "offers.conditions.items")} />

      <FinalCta
        title="On commence ?"
        primary={{ href: "/reservation", label: "Réserver une séance" }}
        secondary={{ href: discoveryHref(catalog.families), label: "Appel découverte offert" }}
      />
    </>
  );
}
