import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { filtersFromParams, toBookingFilters } from "@/components/admin/activity/filters";
import { formatInstant, parseTime, periodRange } from "@/components/admin/activity/format";

describe("écrans d'activité : conversions", () => {
  it("parseTime lit HH:MM au quart d'heure", () => {
    assert.equal(parseTime("08:00"), 480);
    assert.equal(parseTime("8:15"), 495);
    assert.equal(parseTime(" 14:45 "), 885);
    assert.equal(parseTime("24:00"), 1440);
    assert.equal(parseTime("00:00"), 0);
  });

  it("parseTime refuse le reste", () => {
    for (const bad of ["", "8h", "08:10", "24:15", "25:00", "12:60", "abc", "-1:00"]) {
      assert.equal(parseTime(bad), null, bad);
    }
  });

  it("periodRange part du jour donné par le serveur", () => {
    assert.deepEqual(periodRange("7j", "2027-01-11"), { du: "2027-01-11", au: "2027-01-18" });
    assert.deepEqual(periodRange("a-venir", "2027-01-11"), { du: "2027-01-11", au: "" });
    assert.deepEqual(periodRange("passees", "2027-03-01"), { du: "", au: "2027-02-28" });
    assert.deepEqual(periodRange("", "2027-01-11"), { du: "", au: "" });
  });

  it("formatInstant affiche l'heure de Zurich", () => {
    assert.equal(formatInstant("2027-01-12T07:00:00.000Z"), "12 janvier 2027 à 08:00");
    assert.equal(formatInstant("2027-07-12T06:30:00.000Z"), "12 juillet 2027 à 08:30");
  });

  it("les filtres de l'URL du tableau de bord sont repris, les valeurs inconnues ignorées", () => {
    assert.deepEqual(filtersFromParams({ statut: "PENDING" }), { tab: "rendez-vous", status: "PENDING", period: "" });
    assert.deepEqual(filtersFromParams({ periode: "7j", onglet: "demandes" }), { tab: "demandes", status: "", period: "7j" });
    assert.deepEqual(filtersFromParams({ statut: "PERDUE", periode: "1an", onglet: "x" }), { tab: "rendez-vous", status: "", period: "" });
    assert.deepEqual(toBookingFilters({ tab: "rendez-vous", status: "", period: "7j" }, "2027-01-11"), {
      kind: "SLOT",
      status: undefined,
      from: "2027-01-11",
      to: "2027-01-18",
    });
  });
});
