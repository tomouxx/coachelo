import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  addDays,
  formatDay,
  formatMinutes,
  InvalidDay,
  isDay,
  todayInZurich,
  utcToZurich,
  weekdayOf,
  zurichToUtc,
} from "@/lib/time/zurich";

describe("zurich", () => {
  it("isDay refuse un jour inexistant ou mal formé", () => {
    assert.equal(isDay("2027-02-28"), true);
    assert.equal(isDay("2028-02-29"), true);
    assert.equal(isDay("2027-02-30"), false);
    assert.equal(isDay("2027-2-3"), false);
    assert.equal(isDay("2027-13-01"), false);
    assert.equal(isDay(""), false);
  });

  const cases: [string, number, string][] = [
    ["2027-03-27", 600, "2027-03-27T09:00:00.000Z"],
    ["2027-03-28", 60, "2027-03-28T00:00:00.000Z"],
    ["2027-03-28", 150, "2027-03-28T01:30:00.000Z"],
    ["2027-03-28", 180, "2027-03-28T01:00:00.000Z"],
    ["2027-03-28", 600, "2027-03-28T08:00:00.000Z"],
    ["2027-10-30", 600, "2027-10-30T08:00:00.000Z"],
    ["2027-10-31", 90, "2027-10-30T23:30:00.000Z"],
    ["2027-10-31", 150, "2027-10-31T01:30:00.000Z"],
    ["2027-10-31", 600, "2027-10-31T09:00:00.000Z"],
  ];
  for (const [day, minutes, expected] of cases) {
    it(`zurichToUtc("${day}", ${minutes}) vaut ${expected}`, () => {
      assert.equal(zurichToUtc(day, minutes).toISOString(), expected);
    });
  }

  it("zurichToUtc refuse un jour ou une minute invalide", () => {
    assert.throws(() => zurichToUtc("2027-02-30", 600), { name: "InvalidDay", message: "Jour invalide : 2027-02-30" });
    assert.ok(!("status" in new InvalidDay("x")));
    assert.throws(() => zurichToUtc("2027-03-01", -1), InvalidDay);
    assert.throws(() => zurichToUtc("2027-03-01", 1441), InvalidDay);
    assert.throws(() => zurichToUtc("2027-03-01", 10.5), InvalidDay);
  });

  it("utcToZurich et todayInZurich passent minuit à l'heure de Zurich", () => {
    assert.deepEqual(utcToZurich(new Date("2026-12-27T23:00:00Z")), { day: "2026-12-28", minutes: 0 });
    assert.equal(todayInZurich(new Date("2027-03-27T23:30:00Z")), "2027-03-28");
    assert.equal(todayInZurich(new Date("2027-06-30T22:30:00Z")), "2027-07-01");
  });

  it("weekdayOf va de 1 (lundi) à 7 (dimanche)", () => {
    assert.deepEqual(
      ["2026-12-28", "2027-01-01", "2027-03-28"].map(weekdayOf),
      [1, 5, 7],
    );
  });

  it("addDays franchit les mois et les années", () => {
    assert.equal(addDays("2027-02-28", 1), "2027-03-01");
    assert.equal(addDays("2027-01-01", -1), "2026-12-31");
    assert.equal(addDays("2027-03-27", 1), "2027-03-28");
  });

  it("formatDay et formatMinutes", () => {
    assert.equal(formatDay("2027-04-30", "short"), "30 avril 2027");
    assert.equal(formatDay("2027-04-30", "long"), "vendredi, 30 avril 2027");
    assert.equal(formatMinutes(570), "09:30");
    assert.equal(formatMinutes(1140), "19:00");
  });
});
