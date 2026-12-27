import { strict as assert } from "node:assert";
import { after, describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  addMonths,
  dayLabel,
  daysInMonth,
  firstSelectable,
  isSelectable,
  monthGrid,
  monthInRange,
  monthLabel,
  moveFocus,
  type CalendarBounds,
} from "@/components/booking/calendar";
import { bookableFamilies, findDiscoveryFormula } from "@/components/booking/families";
import { availabilityUrl } from "@/components/booking/requests";
import { StepDay } from "@/components/booking/StepDay";
import type { FamilyView, FormulaView } from "@/lib/catalog/types";

const ZONES = ["America/Los_Angeles", "Pacific/Auckland", "Europe/Zurich"];
const initialTz = process.env.TZ;

after(() => {
  if (initialTz === undefined) delete process.env.TZ;
  else process.env.TZ = initialTz;
});

const bounds: CalendarBounds = {
  today: "2026-12-28",
  lastDay: "2027-03-28",
  closedDays: ["2026-12-31", "2027-01-01", "2027-01-03"],
};

/** `data-day` du bouton dont l'étiquette est `label`, dans le rendu de l'étape Date. */
function dataDayOf(html: string, label: string): string | undefined {
  const button = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0];
  return button?.match(/data-day="([^"]+)"/)?.[1];
}

describe("calendar", () => {
  it("monthGrid(2026, 12) place le 28 en colonne du lundi et compte 31 jours", () => {
    const weeks = monthGrid(2026, 12);
    assert.ok(weeks.every((w) => w.length === 7));
    const days = weeks.flat().filter((d) => d !== null);
    assert.equal(days.length, 31);
    assert.equal(days[0], "2026-12-01");
    assert.equal(days[30], "2026-12-31");
    const week = weeks.find((w) => w.includes("2026-12-28"));
    assert.equal(week?.[0], "2026-12-28");
    assert.deepEqual(weeks[0].slice(0, 2), [null, "2026-12-01"]);
  });

  it("le jour cliqué est le jour demandé", () => {
    for (const zone of ZONES) {
      process.env.TZ = zone;
      const weeks = monthGrid(2026, 12);
      assert.equal(weeks.find((w) => w.includes("2026-12-28"))?.[0], "2026-12-28", zone);

      const html = renderToStaticMarkup(
        createElement(StepDay, { bounds, selectedDay: null, announcement: "", loading: false, onSelect: () => {} }),
      );
      const day = dataDayOf(html, "lundi 28 décembre 2026");
      assert.equal(day, "2026-12-28", zone);
      assert.equal(availabilityUrl(day, "f1"), "/api/availability?day=2026-12-28&formule=f1", zone);
    }
  });

  it("l'étape Date désactive les jours fermés et passés, et légende le mois", () => {
    const html = renderToStaticMarkup(
      createElement(StepDay, {
        bounds,
        selectedDay: "2026-12-29",
        announcement: "3 créneaux disponibles ce jour-là.",
        loading: false,
        onSelect: () => {},
      }),
    );
    assert.ok(html.includes('role="grid"'));
    assert.ok(html.includes("<caption"));
    assert.ok(html.includes("décembre 2026"));
    assert.match(html, /<button[^>]*aria-label="jeudi 31 décembre 2026"[^>]*disabled/);
    assert.match(html, /<button[^>]*aria-label="vendredi 25 décembre 2026"[^>]*disabled/);
    assert.match(html, /<button[^>]*aria-label="mardi 29 décembre 2026"[^>]*aria-pressed="true"/);
    assert.match(html, /aria-label="Mois précédent"[^>]*disabled/);
    assert.ok(html.includes('aria-live="polite"'));
    assert.equal(html.match(/tabindex="0"/g)?.length, 1);
  });

  it("dayLabel et monthLabel écrivent le jour et le mois en toutes lettres", () => {
    assert.equal(dayLabel("2027-04-28"), "mercredi 28 avril 2027");
    assert.equal(dayLabel("2027-02-07"), "dimanche 7 février 2027");
    assert.equal(monthLabel({ year: 2027, month: 1 }), "janvier 2027");
  });

  it("daysInMonth et addMonths suivent le calendrier civil", () => {
    assert.equal(daysInMonth(2027, 2), 28);
    assert.equal(daysInMonth(2028, 2), 29);
    assert.equal(daysInMonth(2027, 4), 30);
    assert.deepEqual(addMonths({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
    assert.deepEqual(addMonths({ year: 2027, month: 1 }, -1), { year: 2026, month: 12 });
  });

  it("isSelectable et monthInRange appliquent today, lastDay et closedDays", () => {
    assert.equal(isSelectable("2026-12-27", bounds), false);
    assert.equal(isSelectable("2026-12-28", bounds), true);
    assert.equal(isSelectable("2026-12-31", bounds), false);
    assert.equal(isSelectable("2027-03-28", bounds), true);
    assert.equal(isSelectable("2027-03-29", bounds), false);
    assert.equal(monthInRange({ year: 2026, month: 11 }, bounds), false);
    assert.equal(monthInRange({ year: 2027, month: 3 }, bounds), true);
    assert.equal(monthInRange({ year: 2027, month: 4 }, bounds), false);
    assert.equal(firstSelectable({ year: 2027, month: 1 }, bounds), "2027-01-02");
  });

  it("moveFocus saute les jours fermés et s'arrête aux bornes", () => {
    assert.equal(moveFocus("2026-12-30", "ArrowRight", bounds), "2027-01-02");
    assert.equal(moveFocus("2026-12-28", "ArrowLeft", bounds), null);
    assert.equal(moveFocus("2026-12-28", "ArrowDown", bounds), "2027-01-04");
    assert.equal(moveFocus("2027-01-04", "ArrowUp", bounds), "2026-12-28");
    assert.equal(moveFocus("2026-12-28", "PageDown", bounds), "2027-01-28");
    assert.equal(moveFocus("2027-01-31", "PageDown", bounds), "2027-02-28");
    assert.equal(moveFocus("2027-01-28", "PageUp", bounds), "2026-12-28");
    assert.equal(moveFocus("2026-12-28", "PageUp", bounds), null);
    assert.equal(moveFocus("2027-03-28", "PageDown", bounds), null);
    assert.equal(moveFocus("2027-02-01", "PageUp", bounds), "2027-01-02");
  });
});

function formula(id: string, label: string, bookingMode: FormulaView["bookingMode"], durationMin: number | null): FormulaView {
  return {
    id,
    label,
    detail: "",
    launchPriceCents: null,
    fullPriceCents: null,
    installments: 1,
    unit: "",
    priceText: "Offert",
    bookingMode,
    durationMin,
    sortOrder: 0,
    visible: true,
  };
}

function family(id: string, formulas: FormulaView[]): FamilyView {
  return {
    id,
    slug: id,
    kind: "FAMILY",
    name: id,
    tagline: "",
    accent: "dark",
    imageId: null,
    entryFormula: null,
    sortOrder: 0,
    visible: true,
    offers: [
      {
        id: `${id}-o`,
        slug: `${id}-o`,
        name: "Offre",
        format: "",
        includes: [],
        description: null,
        audience: "",
        tag: "",
        places: [],
        imageId: null,
        featuredFormula: null,
        formulas,
        sortOrder: 0,
        visible: true,
      },
    ],
  };
}

describe("formules du parcours", () => {
  it("bookableFamilies retire les formules NONE et les familles devenues vides", () => {
    const result = bookableFamilies([
      family("a", [formula("a1", "Séance", "SLOT", 60), formula("a2", "Bon cadeau", "NONE", null)]),
      family("b", [formula("b1", "Sur devis", "NONE", null)]),
      family("c", [formula("c1", "Pack", "REQUEST", null), formula("c2", "Sans durée", "SLOT", null)]),
    ]);
    assert.deepEqual(
      result.map((f) => [f.id, f.offers[0].formulas.map((x) => x.id)]),
      [["a", ["a1"]], ["c", ["c1"]]],
    );
  });

  it("findDiscoveryFormula repère l'appel découverte par son libellé", () => {
    const families = [family("carte", [formula("x", "Mesures", "REQUEST", null), formula("y", "Appel découverte", "SLOT", 20)])];
    assert.equal(findDiscoveryFormula(families)?.id, "y");
    assert.equal(findDiscoveryFormula([family("z", [formula("z1", "Séance", "SLOT", 60)])]), null);
  });
});
