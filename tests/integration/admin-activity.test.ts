import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { DELETE as deleteException } from "@/app/api/admin/availability-exceptions/[id]/route";
import { GET as listExceptions, POST as createException } from "@/app/api/admin/availability-exceptions/route";
import { DELETE as deleteRule, PATCH as patchRule } from "@/app/api/admin/availability-rules/[id]/route";
import { GET as listRules, POST as createRule } from "@/app/api/admin/availability-rules/route";
import { DELETE as deleteBooking, PATCH as patchBooking } from "@/app/api/admin/bookings/[id]/route";
import { GET as listBookingsRoute } from "@/app/api/admin/bookings/route";
import type { BookingView } from "@/app/api/admin/bookings/view";
import { GET as availability } from "@/app/api/availability/route";
import { createBooking } from "@/lib/booking/create";
import type { AvailabilityResponse } from "@/lib/booking/schema";
import { addDays, todayInZurich, weekdayOf } from "@/lib/time/zurich";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, publicRequest, readJson } from "../helpers/http";
import { clearOutbox, readOutbox } from "../helpers/outbox";
import { makeCatalog, makeRule } from "../helpers/seed";

// Les routes lisent l'horloge : le jour réservé est le premier lundi à deux jours au moins.
function nextMonday(): string {
  let day = addDays(todayInZurich(), 2);
  while (weekdayOf(day) !== 1) day = addDays(day, 1);
  return day;
}

let ipCounter = 0;
async function slotStarts(day: string, formule: string): Promise<number[]> {
  ipCounter += 1;
  const qs = new URLSearchParams({ day, formule });
  const req = publicRequest("GET", `/api/availability?${qs}`, undefined, { "x-forwarded-for": `203.0.113.${ipCounter}` });
  const res = await availability(req, ctx());
  assert.equal(res.status, 200);
  return (await readJson<AvailabilityResponse>(res)).slots.map((s) => s.startMin);
}

const person = { firstName: "Léa", lastName: "Martin", email: "lea@exemple.ch", phone: "0790000000", consent: true as const };

async function bookedMonday() {
  const { slot, request } = await makeCatalog();
  await makeRule(1, 480, 720);
  const day = nextMonday();
  const booking = await createBooking({ kind: "SLOT", formulaId: slot.id, day, startMin: 540, ...person });
  return { slot, request, day, booking };
}

async function patch(id: string, body: unknown) {
  return patchBooking(await adminRequest("PATCH", `/api/admin/bookings/${id}`, body), ctx({ id }));
}

describe("API admin des réservations", () => {
  beforeEach(async () => {
    await resetDb();
    clearOutbox();
  });

  it("une annulation supprime les BookingBucket et rend le créneau à GET /api/availability", async () => {
    const { slot, day, booking } = await bookedMonday();
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: booking.id } }), 4);
    assert.ok(!(await slotStarts(day, slot.id)).includes(540));

    const res = await patch(booking.id, { status: "CANCELLED" });
    assert.equal(res.status, 200);
    assert.equal((await readJson<BookingView>(res)).status, "CANCELLED");
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: booking.id } }), 0);
    assert.ok((await slotStarts(day, slot.id)).includes(540));
  });

  it("réactiver recrée les buckets, ou lève SlotTaken si le créneau a été repris", async () => {
    const { slot, day, booking } = await bookedMonday();
    await patch(booking.id, { status: "CANCELLED" });
    const back = await patch(booking.id, { status: "PENDING" });
    assert.equal(back.status, 200);
    assert.equal(await prisma.bookingBucket.count({ where: { bookingId: booking.id } }), 4);

    await patch(booking.id, { status: "CANCELLED" });
    await createBooking({ kind: "SLOT", formulaId: slot.id, day, startMin: 540, ...person, email: "autre@exemple.ch" });
    const taken = await patch(booking.id, { status: "CONFIRMED" });
    assert.equal(taken.status, 409);
    assert.equal((await readJson(taken)).code, "SlotTaken");
    assert.equal((await prisma.booking.findUnique({ where: { id: booking.id } }))?.status, "CANCELLED");
  });

  it("confirmer envoie l'e-mail une seule fois, les notes s'enregistrent", async () => {
    const { booking } = await bookedMonday();
    assert.equal((await patch(booking.id, { status: "CONFIRMED" })).status, 200);
    await patch(booking.id, { status: "CONFIRMED", notes: "  Apporter une serviette  " });
    const mails = readOutbox<{ to: string; subject: string }>().filter((m) => m.to === person.email);
    assert.equal(mails.length, 1);
    assert.match(mails[0].subject, /confirmé/);
    const row = await prisma.booking.findUnique({ where: { id: booking.id } });
    assert.equal(row?.notes, "Apporter une serviette");

    const cleared = await readJson<BookingView>(await patch(booking.id, { notes: "" }));
    assert.equal(cleared.notes, null);
  });

  it("confirmer une formule offerte : « Offerte » dans l'e-mail et dans la fiche", async () => {
    const { offer } = await makeCatalog();
    const free = await prisma.formula.create({
      data: { offerId: offer.id, label: "Séance découverte", priceText: "Offerte", bookingMode: "SLOT", durationMin: 45 },
    });
    await makeRule(1, 480, 720);
    const booking = await createBooking({ kind: "SLOT", formulaId: free.id, day: nextMonday(), startMin: 540, ...person });
    assert.equal(booking.priceCents, null);

    const res = await patch(booking.id, { status: "CONFIRMED" });
    assert.equal((await readJson<BookingView>(res)).priceText, "Offerte");
    const mail = readOutbox<{ to: string; subject: string; html: string; text: string }>().find(
      (m) => m.to === person.email && /confirmé/.test(m.subject),
    );
    assert.ok(mail);
    assert.match(mail.html, /Offerte/);
    assert.match(mail.text, /Prix : Offerte/);
    assert.doesNotMatch(mail.text, /Sur demande/);
  });

  it("statut inconnu refusé, réservation absente en 404", async () => {
    const { booking } = await bookedMonday();
    const bad = await patch(booking.id, { status: "PERDUE" });
    assert.equal(bad.status, 400);
    assert.equal((await readJson(bad)).code, "ValidationFailed");
    const missing = await patch("absente", { status: "CONFIRMED" });
    assert.equal(missing.status, 404);
    assert.equal((await readJson<{ code: string }>(missing)).code, "BookingNotFound");
  });

  it("la suppression retire la réservation et ses buckets", async () => {
    const { booking } = await bookedMonday();
    const req = await adminRequest("DELETE", `/api/admin/bookings/${booking.id}`);
    const res = await deleteBooking(req, ctx({ id: booking.id }));
    assert.equal(res.status, 200);
    assert.equal(await prisma.booking.count(), 0);
    assert.equal(await prisma.bookingBucket.count(), 0);
    const again = await deleteBooking(await adminRequest("DELETE", "/api/admin/bookings/x"), ctx({ id: booking.id }));
    assert.equal(again.status, 404);
    assert.equal((await readJson<{ code: string }>(again)).code, "BookingNotFound");
  });

  it("la liste filtre par onglet, statut et période", async () => {
    const { request, day, booking } = await bookedMonday();
    const demand = await createBooking({ kind: "REQUEST", formulaId: request.id, ...person });
    const list = async (qs: string) =>
      (await readJson<BookingView[]>(await listBookingsRoute(await adminRequest("GET", `/api/admin/bookings?${qs}`), ctx()))).map((b) => b.id);

    assert.deepEqual(await list("kind=SLOT"), [booking.id]);
    assert.deepEqual(await list("kind=REQUEST"), [demand.id]);
    assert.equal((await list("")).length, 2);
    assert.deepEqual(await list(`kind=SLOT&du=${day}&au=${day}`), [booking.id]);
    assert.deepEqual(await list(`kind=SLOT&du=${addDays(day, 1)}`), []);
    assert.deepEqual(await list("statut=CONFIRMED"), []);
    const bad = await listBookingsRoute(await adminRequest("GET", "/api/admin/bookings?du=2027-02-30"), ctx());
    assert.equal(bad.status, 400);
  });
});

describe("API admin des disponibilités", () => {
  beforeEach(resetDb);

  async function postRule(body: unknown) {
    return createRule(await adminRequest("POST", "/api/admin/availability-rules", body), ctx());
  }

  it("deux plages le même jour, chevauchement refusé sur startMin", async () => {
    assert.equal((await postRule({ weekday: 1, startMin: 480, endMin: 720 })).status, 201);
    assert.equal((await postRule({ weekday: 1, startMin: 720, endMin: 840 })).status, 201);
    const clash = await postRule({ weekday: 1, startMin: 600, endMin: 780 });
    assert.equal(clash.status, 400);
    const body = await readJson<{ code: string; fields: Record<string, string> }>(clash);
    assert.equal(body.code, "ValidationFailed");
    assert.equal(body.fields.startMin, "Cette plage en chevauche une autre.");
    assert.equal((await postRule({ weekday: 2, startMin: 600, endMin: 780 })).status, 201);

    const rules = await readJson<unknown[]>(await listRules(await adminRequest("GET", "/api/admin/availability-rules"), ctx()));
    assert.equal(rules.length, 3);
  });

  it("minutes hors quart d'heure, fin avant début et jour hors 1 à 7 refusés", async () => {
    assert.equal((await postRule({ weekday: 1, startMin: 485, endMin: 720 })).status, 400);
    assert.equal((await postRule({ weekday: 1, startMin: 720, endMin: 720 })).status, 400);
    assert.equal((await postRule({ weekday: 8, startMin: 480, endMin: 720 })).status, 400);
    assert.equal((await postRule({ weekday: 1, startMin: 0, endMin: 1440 })).status, 201);
  });

  it("une plage désactivée ne bloque plus, sa réactivation est contrôlée", async () => {
    const a = await makeRule(3, 480, 720);
    const off = await patchRule(await adminRequest("PATCH", "/x", { active: false }), ctx({ id: a.id }));
    assert.equal(off.status, 200);
    assert.equal((await readJson<{ active: boolean; startMin: number }>(off)).startMin, 480);
    assert.equal((await postRule({ weekday: 3, startMin: 540, endMin: 600 })).status, 201);
    const on = await patchRule(await adminRequest("PATCH", "/x", { active: true }), ctx({ id: a.id }));
    assert.equal(on.status, 400);
    const moved = await patchRule(await adminRequest("PATCH", "/x", { startMin: 600, endMin: 660 }), ctx({ id: a.id }));
    assert.equal(moved.status, 200);
    assert.equal((await prisma.availabilityRule.findUnique({ where: { id: a.id } }))?.active, false);

    assert.equal((await deleteRule(await adminRequest("DELETE", "/x"), ctx({ id: a.id }))).status, 200);
    assert.equal((await deleteRule(await adminRequest("DELETE", "/x"), ctx({ id: a.id }))).status, 404);
  });

  it("exceptions : fermeture, plage, jour passé et note trop longue", async () => {
    const post = async (body: unknown) =>
      createException(await adminRequest("POST", "/api/admin/availability-exceptions", body), ctx());
    const day = addDays(todayInZurich(), 3);

    const off = await post({ day, allDayOff: true, startMin: 480, endMin: 600, note: "Vacances" });
    assert.equal(off.status, 201);
    const offBody = await readJson<{ id: string; startMin: number | null; day: string }>(off);
    assert.equal(offBody.startMin, null);
    assert.equal(offBody.day, day);

    assert.equal((await post({ day, startMin: 540, endMin: 600 })).status, 201);
    assert.equal((await post({ day, startMin: 600, endMin: 540 })).status, 400);
    assert.equal((await post({ day })).status, 400);
    const past = await post({ day: addDays(todayInZurich(), -1), allDayOff: true });
    assert.equal((await readJson<{ fields: Record<string, string> }>(past)).fields.day, "Cette date est passée.");
    assert.equal((await post({ day, allDayOff: true, note: "x".repeat(191) })).status, 400);

    const listed = await readJson<unknown[]>(await listExceptions(await adminRequest("GET", "/x"), ctx()));
    assert.equal(listed.length, 2);
    assert.equal((await deleteException(await adminRequest("DELETE", "/x"), ctx({ id: offBody.id }))).status, 200);
    assert.equal(await prisma.availabilityException.count(), 1);
  });
});
