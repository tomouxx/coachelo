import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import {
  bucketsFor,
  getAvailableSlots,
  getClosedDays,
  getDayRanges,
  mergeRanges,
} from "@/lib/booking/slots";
import { prisma, resetDb } from "../helpers/db";
import { makeRule } from "../helpers/seed";

// Lundi 11 janvier 2027, 8 h à Zurich (UTC+1).
const NOW = new Date("2027-01-11T07:00:00Z");
const MONDAY = "2027-01-18";

async function takeBuckets(day: string, startMin: number, durationMin: number): Promise<void> {
  await prisma.booking.create({
    data: {
      kind: "SLOT",
      offerName: "Offre",
      formulaLabel: "Formule",
      priceTier: "LAUNCH",
      day,
      startMin,
      durationMin,
      firstName: "Léa",
      lastName: "Martin",
      email: "lea@exemple.ch",
      phone: "0790000000",
      buckets: { create: bucketsFor(startMin, durationMin).map((bucket) => ({ day, bucket })) },
    },
  });
}

function starts(slots: { startMin: number }[]): number[] {
  return slots.map((s) => s.startMin);
}

const range = (from: number, to: number) =>
  Array.from({ length: (to - from) / 15 + 1 }, (_, i) => from + i * 15);

describe("créneaux", () => {
  beforeEach(resetDb);

  it("deux plages le même jour : toutes deux proposées", async () => {
    await makeRule(1, 480, 720);
    await makeRule(1, 840, 1080);
    const slots = await getAvailableSlots(MONDAY, 60, NOW);
    assert.deepEqual(starts(slots), [...range(480, 660), ...range(840, 1020)]);
    assert.equal(slots.filter((s) => s.startMin < 720).length, 13);
    assert.equal(slots.filter((s) => s.startMin >= 840).length, 13);
    assert.ok(!slots.some((s) => s.startMin > 660 && s.startMin < 840));
    assert.deepEqual(slots[0], { startMin: 480, label: "08:00" });
  });

  it("une réservation de 9 h à 10 h laisse 6 créneaux le matin", async () => {
    await makeRule(1, 480, 720);
    await takeBuckets(MONDAY, 540, 60);
    const slots = await getAvailableSlots(MONDAY, 60, NOW);
    assert.deepEqual(starts(slots), [480, 600, 615, 630, 645, 660]);
  });

  it("exception de fermeture : aucun créneau", async () => {
    await makeRule(1, 480, 720);
    await prisma.availabilityException.create({ data: { day: MONDAY, allDayOff: true } });
    assert.deepEqual(await getAvailableSlots(MONDAY, 60, NOW), []);
    assert.deepEqual(await getDayRanges(MONDAY), []);
  });

  it("exception avec plage : elle remplace les règles du jour", async () => {
    await makeRule(1, 480, 720);
    await prisma.availabilityException.create({ data: { day: MONDAY, startMin: 900, endMin: 1020 } });
    assert.deepEqual(await getDayRanges(MONDAY), [{ startMin: 900, endMin: 1020 }]);
    assert.deepEqual(starts(await getAvailableSlots(MONDAY, 60, NOW)), [900, 915, 930, 945, 960]);
  });

  it("aucun créneau à moins de 12 heures", async () => {
    await makeRule(1, 480, 1080);
    await makeRule(2, 480, 720);
    assert.deepEqual(await getAvailableSlots("2027-01-11", 60, NOW), []);
    const next = await getAvailableSlots("2027-01-12", 60, NOW);
    assert.equal(next[0].startMin, 480);
    // 19 h 45 le 11 : 20 h est le premier instant à 12 heures.
    const evening = new Date("2027-01-11T18:45:00Z");
    assert.deepEqual(starts(await getAvailableSlots("2027-01-12", 60, evening)).slice(0, 2), [480, 495]);
    const later = new Date("2027-01-11T19:15:00Z");
    assert.equal((await getAvailableSlots("2027-01-12", 60, later))[0].startMin, 495);
  });

  it("jour passé ou au-delà de l'horizon : aucun créneau", async () => {
    await makeRule(1, 480, 720);
    assert.deepEqual(await getAvailableSlots("2027-01-04", 60, NOW), []);
    assert.equal((await getAvailableSlots("2027-04-05", 60, NOW)).length, 13);
    assert.deepEqual(await getAvailableSlots("2027-04-12", 60, NOW), []);
  });

  it("formule de 20 min : deux buckets occupés", async () => {
    assert.deepEqual(bucketsFor(480, 20), [480, 495]);
    assert.deepEqual(bucketsFor(480, 75), [480, 495, 510, 525, 540]);
    await makeRule(1, 480, 720);
    assert.equal((await getAvailableSlots(MONDAY, 20, NOW)).length, 15);
    await takeBuckets(MONDAY, 480, 20);
    const slots = starts(await getAvailableSlots(MONDAY, 20, NOW));
    assert.equal(slots[0], 510);
  });

  it("une règle inactive est ignorée, une plage qui ne commence pas sur la grille est arrondie", async () => {
    await prisma.availabilityRule.create({ data: { weekday: 1, startMin: 480, endMin: 720, active: false } });
    await makeRule(1, 485, 600);
    assert.deepEqual(starts(await getAvailableSlots(MONDAY, 60, NOW)), [495, 510, 525, 540]);
  });

  it("mergeRanges fusionne les plages qui se touchent ou se chevauchent", () => {
    assert.deepEqual(
      mergeRanges([
        { startMin: 840, endMin: 900 },
        { startMin: 480, endMin: 720 },
        { startMin: 720, endMin: 780 },
        { startMin: 870, endMin: 960 },
      ]),
      [
        { startMin: 480, endMin: 780 },
        { startMin: 840, endMin: 960 },
      ],
    );
  });

  it("getClosedDays : jours sans plage de l'intervalle", async () => {
    await makeRule(1, 480, 720);
    await makeRule(3, 480, 720);
    await prisma.availabilityException.create({ data: { day: "2027-01-20", allDayOff: true } });
    await prisma.availabilityException.create({ data: { day: "2027-01-23", startMin: 540, endMin: 600 } });
    assert.deepEqual(await getClosedDays("2027-01-18", "2027-01-24"), [
      "2027-01-19",
      "2027-01-20",
      "2027-01-21",
      "2027-01-22",
      "2027-01-24",
    ]);
  });
});
