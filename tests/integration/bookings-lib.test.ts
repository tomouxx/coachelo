import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { createBooking, updateBooking } from "@/lib/booking/create";
import type { BookingInput } from "@/lib/booking/schema";
import { getAvailableSlots } from "@/lib/booking/slots";
import { prisma, resetDb } from "../helpers/db";
import { makeCatalog, makeRule } from "../helpers/seed";

// Lundi 11 janvier 2027, 8 h à Zurich : le tarif de lancement court jusqu'au 30 avril.
const NOW = new Date("2027-01-11T07:00:00Z");

const person = {
  firstName: "Léa",
  lastName: "Martin",
  email: "lea@exemple.ch",
  phone: "0790000000",
  consent: true as const,
};

function slotInput(formulaId: string, day: string, startMin: number): BookingInput {
  return { kind: "SLOT", formulaId, day, startMin, ...person };
}

async function rejectsWith(promise: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(promise, (err: { code?: string }) => err.code === code);
}

describe("createBooking", () => {
  beforeEach(resetDb);

  it("Jour demandé : le 2027-01-18 à 540 minutes", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const booking = await createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW });
    assert.equal(booking.day, "2027-01-18");
    assert.equal(booking.startMin, 540);
    assert.equal(booking.startsAt?.toISOString(), "2027-01-18T08:00:00.000Z");
    assert.equal(booking.endsAt?.toISOString(), "2027-01-18T09:00:00.000Z");
    assert.equal(booking.durationMin, 60);
    assert.equal(booking.status, "PENDING");
  });

  it("formule de 75 min : fin recalculée et cinq buckets", async () => {
    const { slot } = await makeCatalog();
    await prisma.formula.update({ where: { id: slot.id }, data: { durationMin: 75 } });
    await makeRule(2, 480, 720);
    const booking = await createBooking(slotInput(slot.id, "2027-01-12", 480), { now: NOW });
    assert.equal(booking.startsAt?.toISOString(), "2027-01-12T07:00:00.000Z");
    assert.equal(booking.endsAt?.toISOString(), "2027-01-12T08:15:00.000Z");
    assert.equal(booking.priceCents, 12000);
    assert.equal(booking.priceTier, "LAUNCH");
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: booking.id } }), 5);
  });

  it("Tarif acquis : LAUNCH avant pricing.launchUntil, FULL après", async () => {
    const { slot, request } = await makeCatalog();
    await makeRule(1, 480, 720);
    const before = await createBooking(slotInput(slot.id, "2027-01-18", 480), { now: NOW });
    assert.equal(before.priceTier, "LAUNCH");
    assert.equal(before.priceCents, 12000);

    const may = new Date("2027-05-01T06:00:00Z");
    const after = await createBooking(slotInput(slot.id, "2027-05-03", 480), { now: may });
    assert.equal(after.priceTier, "FULL");
    assert.equal(after.priceCents, 15000);

    const lastDay = await createBooking({ kind: "REQUEST", formulaId: request.id, ...person }, {
      now: new Date("2027-04-30T20:00:00Z"),
    });
    assert.equal(lastDay.priceTier, "LAUNCH");

    await prisma.setting.create({ data: { key: "pricing.launchUntil", value: "2027-01-10", updatedBy: "test" } });
    const moved = await createBooking({ kind: "REQUEST", formulaId: request.id, ...person }, { now: NOW });
    assert.equal(moved.priceTier, "FULL");
    assert.equal(moved.priceCents, 120000);
  });

  it("formule NONE ou SLOT sans durée : FormulaNotBookable", async () => {
    const { slot, request } = await makeCatalog();
    await prisma.formula.update({ where: { id: request.id }, data: { bookingMode: "NONE" } });
    await rejectsWith(createBooking({ kind: "REQUEST", formulaId: request.id, ...person }, { now: NOW }), "FormulaNotBookable");
    await prisma.formula.update({ where: { id: slot.id }, data: { durationMin: null } });
    await rejectsWith(createBooking(slotInput(slot.id, "2027-01-18", 480), { now: NOW }), "FormulaNotBookable");
  });

  it("offre masquée : FormulaNotFound", async () => {
    const { slot, offer } = await makeCatalog();
    await prisma.offer.update({ where: { id: offer.id }, data: { visible: false } });
    await rejectsWith(createBooking(slotInput(slot.id, "2027-01-18", 480), { now: NOW }), "FormulaNotFound");
  });

  it("deux créations simultanées sur le même créneau : une réussite, un SlotTaken", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const results = await Promise.allSettled([
      createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW }),
      createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    assert.equal(rejected.reason.code, "SlotTaken");
    assert.equal(await prisma.booking.count(), 1);
  });

  it("deux créneaux qui se chevauchent (9 h 60 min, 9 h 30 45 min) : une seule réservation", async () => {
    const { slot, offer } = await makeCatalog();
    const short = await prisma.formula.create({
      data: { offerId: offer.id, label: "45 min", fullPriceCents: 9000, bookingMode: "SLOT", durationMin: 45 },
    });
    await makeRule(1, 480, 720);
    const results = await Promise.allSettled([
      createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW }),
      createBooking(slotInput(short.id, "2027-01-18", 570), { now: NOW }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    assert.equal(rejected.reason.code, "SlotTaken");
    assert.equal(await prisma.booking.count(), 1);
  });
});

describe("updateBooking", () => {
  beforeEach(resetDb);

  it("annuler libère les buckets et le créneau redevient réservable", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const booking = await createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW });
    const { booking: cancelled } = await updateBooking(booking.id, { status: "CANCELLED" });
    assert.equal(cancelled.status, "CANCELLED");
    assert.equal(await prisma.bookingBucket.count(), 0);
    const slots = await getAvailableSlots("2027-01-18", 60, NOW);
    assert.ok(slots.some((s) => s.startMin === 540));
  });

  it("réactiver : buckets recréés, ou SlotTaken et statut inchangé si le créneau est repris", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const first = await createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW });
    await updateBooking(first.id, { status: "CANCELLED" });
    await updateBooking(first.id, { status: "PENDING" });
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: first.id } }), 4);

    await updateBooking(first.id, { status: "CANCELLED" });
    await createBooking(slotInput(slot.id, "2027-01-18", 570), { now: NOW });
    await rejectsWith(updateBooking(first.id, { status: "CONFIRMED" }), "SlotTaken");
    const unchanged = await prisma.booking.findUniqueOrThrow({ where: { id: first.id } });
    assert.equal(unchanged.status, "CANCELLED");
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: first.id } }), 0);
  });

  it("CONFIRMED : becameConfirmed vrai une fois, faux au second appel ; notes seules", async () => {
    const { request } = await makeCatalog();
    const booking = await createBooking({ kind: "REQUEST", formulaId: request.id, ...person }, { now: NOW });
    assert.equal((await updateBooking(booking.id, { status: "CONFIRMED" })).becameConfirmed, true);
    assert.equal((await updateBooking(booking.id, { status: "CONFIRMED" })).becameConfirmed, false);
    const { booking: noted, becameConfirmed } = await updateBooking(booking.id, { notes: "Rappeler" });
    assert.equal(noted.notes, "Rappeler");
    assert.equal(noted.status, "CONFIRMED");
    assert.equal(becameConfirmed, false);
  });

  it("réservation absente : BookingNotFound ; suppression : buckets supprimés par cascade", async () => {
    await rejectsWith(updateBooking("inconnue", { status: "CONFIRMED" }), "BookingNotFound");
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const booking = await createBooking(slotInput(slot.id, "2027-01-18", 540), { now: NOW });
    await prisma.booking.delete({ where: { id: booking.id } });
    assert.equal(await prisma.bookingBucket.count(), 0);
  });
});
