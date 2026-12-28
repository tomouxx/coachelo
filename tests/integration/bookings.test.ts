import { strict as assert } from "node:assert";
import { afterEach, beforeEach, describe, it } from "node:test";
import { GET as availability } from "@/app/api/availability/route";
import { POST as book } from "@/app/api/bookings/route";
import type { AvailabilityResponse, BookingResponse } from "@/lib/booking/schema";
import { setTransportForTests } from "@/lib/mail";
import { addDays, todayInZurich, weekdayOf } from "@/lib/time/zurich";
import { prisma, resetDb } from "../helpers/db";
import { ctx, publicRequest, readJson } from "../helpers/http";
import { clearOutbox, readOutbox } from "../helpers/outbox";
import { makeCatalog, makeRule } from "../helpers/seed";

process.env.ADMIN_EMAILS = "elodie@exemple.ch, admin@exemple.ch";

// Les routes lisent l'horloge : le jour réservé est le premier lundi à deux jours au moins.
function nextMonday(): string {
  let day = addDays(todayInZurich(), 2);
  while (weekdayOf(day) !== 1) day = addDays(day, 1);
  return day;
}

let ipCounter = 0;
function freshIp(): string {
  ipCounter += 1;
  return `198.51.100.${ipCounter}`;
}

function post(body: unknown, ip = freshIp()) {
  return book(publicRequest("POST", "/api/bookings", body, { "x-forwarded-for": ip }), ctx());
}

function slotsFor(day: string, formule: string, ip = freshIp()) {
  const qs = new URLSearchParams({ day, formule });
  return availability(publicRequest("GET", `/api/availability?${qs}`, undefined, { "x-forwarded-for": ip }), ctx());
}

const person = {
  firstName: "Léa",
  lastName: "Martin",
  email: "lea@exemple.ch",
  phone: "+41 79 000 00 00",
  goal: "Reprendre",
  message: "",
  consent: true,
};

interface Outboxed {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

describe("routes publiques de réservation", () => {
  beforeEach(async () => {
    await resetDb();
    clearOutbox();
  });
  afterEach(() => setTransportForTests(null));

  it("Réservation sur créneau : créneaux, 201, quatre buckets, deux e-mails", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const day = nextMonday();

    const res = await slotsFor(day, slot.id);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const { slots } = await readJson<AvailabilityResponse>(res);
    assert.equal(slots.length, 13);
    assert.deepEqual(slots[0], { startMin: 480, label: "08:00" });

    const created = await post({ kind: "SLOT", formulaId: slot.id, day, startMin: slots[0].startMin, ...person });
    assert.equal(created.status, 201);
    const body = await readJson<BookingResponse>(created);
    assert.equal(body.kind, "SLOT");
    assert.equal(body.status, "PENDING");
    assert.deepEqual({ ...body.summary, priceText: undefined }, {
      offerName: "Coaching en salle",
      formulaLabel: "Séance découverte",
      day,
      startMin: 480,
      durationMin: 60,
      priceText: undefined,
    });
    assert.match(body.summary.priceText, /CHF la séance$/);

    const bookings = await prisma.booking.findMany({ include: { buckets: true } });
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].id, body.id);
    assert.equal(bookings[0].kind, "SLOT");
    assert.equal(bookings[0].goal, "Reprendre");
    assert.equal(bookings[0].message, null);
    assert.deepEqual(bookings[0].buckets.map((b) => b.bucket).sort(), [480, 495, 510, 525]);

    const mails = readOutbox<Outboxed>();
    assert.equal(mails.length, 2);
    const client = mails.find((m) => m.to === "lea@exemple.ch");
    const admin = mails.find((m) => Array.isArray(m.to));
    assert.equal(client?.subject, "Ta demande de rendez-vous est bien reçue");
    // La cliente répond à l'adresse de contact, pas à la boîte d'envoi.
    assert.equal(client?.replyTo, "contact@coachelo.ch");
    assert.deepEqual(admin?.to, ["contact@coachelo.ch", "elodie@exemple.ch", "admin@exemple.ch"]);
    assert.equal(admin?.replyTo, "lea@exemple.ch");
    assert.equal(admin?.subject, "Nouvelle demande : Léa Martin");

    const after = await readJson<AvailabilityResponse>(await slotsFor(day, slot.id));
    assert.equal(after.slots[0].startMin, 540);
  });

  it("Créneau pris : deux réservations identiques lancées ensemble, un 201 et un 409", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const input = { kind: "SLOT", formulaId: slot.id, day: nextMonday(), startMin: 540, ...person };
    const results = await Promise.all([post(input), post(input)]);
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 409]);
    const refused = results.find((r) => r.status === 409)!;
    assert.equal((await readJson(refused)).code, "SlotTaken");
    assert.equal(await prisma.booking.count(), 1);
  });

  it("REQUEST : aucun bucket, jour nul", async () => {
    const { request } = await makeCatalog();
    const res = await post({ kind: "REQUEST", formulaId: request.id, ...person });
    assert.equal(res.status, 201);
    const body = await readJson<BookingResponse>(res);
    assert.equal(body.summary.day, null);
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: body.id }, include: { buckets: true } });
    assert.equal(booking.day, null);
    assert.equal(booking.startsAt, null);
    assert.equal(booking.buckets.length, 0);
    assert.equal(booking.priceCents, 120000);
    const client = readOutbox<Outboxed>().find((m) => m.to === "lea@exemple.ch");
    assert.equal(client?.subject, "Ta demande est bien reçue");
  });

  it("e-mail saisi avec une espace finale et des majuscules : 201, adresse normalisée", async () => {
    const { request } = await makeCatalog();
    const res = await post({ kind: "REQUEST", formulaId: request.id, ...person, email: " Lea@Exemple.CH " });
    assert.equal(res.status, 201);
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: (await readJson<BookingResponse>(res)).id } });
    assert.equal(booking.email, "lea@exemple.ch");
  });

  it("clé inconnue (endsAt) : 400", async () => {
    const { slot } = await makeCatalog();
    const res = await post({
      kind: "SLOT", formulaId: slot.id, day: nextMonday(), startMin: 480, endsAt: "2027-01-01", ...person,
    });
    assert.equal(res.status, 400);
    assert.equal((await readJson(res)).code, "ValidationFailed");
  });

  it("champ invalide : 400 avec le détail par champ", async () => {
    const { request } = await makeCatalog();
    const res = await post({ kind: "REQUEST", formulaId: request.id, ...person, email: "pas-un-email", consent: false });
    assert.equal(res.status, 400);
    const fields = (await readJson<{ fields: Record<string, string> }>(res)).fields;
    assert.ok(fields.email);
    assert.ok(fields.consent);
  });

  it("kind qui ne correspond pas au mode : 422", async () => {
    const { request } = await makeCatalog();
    const res = await post({ kind: "SLOT", formulaId: request.id, day: nextMonday(), startMin: 480, ...person });
    assert.equal(res.status, 422);
    const body = await readJson(res);
    assert.equal(body.code, "BookingKindMismatch");
    assert.equal(body.error, "Cette formule se réserve sur demande.");
  });

  it("formule masquée : 404 FormulaNotFound", async () => {
    const { slot } = await makeCatalog();
    await prisma.formula.update({ where: { id: slot.id }, data: { visible: false } });
    const res = await post({ kind: "SLOT", formulaId: slot.id, day: nextMonday(), startMin: 480, ...person });
    assert.equal(res.status, 404);
    assert.equal((await readJson(res)).code, "FormulaNotFound");
  });

  it("startMin hors des créneaux proposés : 409 SlotUnavailable", async () => {
    const { slot } = await makeCatalog();
    await makeRule(1, 480, 720);
    const res = await post({ kind: "SLOT", formulaId: slot.id, day: nextMonday(), startMin: 690, ...person });
    assert.equal(res.status, 409);
    assert.equal((await readJson(res)).code, "SlotUnavailable");
  });

  it("champ leurre rempli : 201, aucune ligne, aucun e-mail", async () => {
    const { request } = await makeCatalog();
    const res = await post({ kind: "REQUEST", formulaId: request.id, ...person, website: "http://spam" });
    assert.equal(res.status, 201);
    assert.equal((await readJson<BookingResponse>(res)).id, "");
    assert.equal(await prisma.booking.count(), 0);
    assert.equal(readOutbox().length, 0);
  });

  it("sixième appel dans l'heure : 429", async () => {
    const ip = "192.0.2.50";
    for (let i = 0; i < 5; i += 1) assert.equal((await post({}, ip)).status, 400);
    const res = await post({}, ip);
    assert.equal(res.status, 429);
    assert.ok(res.headers.get("retry-after"));
  });

  it("injection dans un e-mail : le prénom <b>x</b> est échappé", async () => {
    const { request } = await makeCatalog();
    await post({ kind: "REQUEST", formulaId: request.id, ...person, firstName: "<b>x</b>" });
    const mails = readOutbox<Outboxed>();
    assert.equal(mails.length, 2);
    for (const m of mails) {
      assert.ok(m.html.includes("&lt;b&gt;x&lt;/b&gt;"));
      assert.ok(!m.html.includes("<b>x</b>"));
    }
  });

  it("transport qui lève : 201 et la réservation existe", async () => {
    const { request } = await makeCatalog();
    const original = console.error;
    console.error = () => {};
    setTransportForTests({ name: "smtp", send: async () => Promise.reject(new Error("smtp")) });
    try {
      const res = await post({ kind: "REQUEST", formulaId: request.id, ...person });
      assert.equal(res.status, 201);
    } finally {
      console.error = original;
    }
    assert.equal(await prisma.booking.count(), 1);
  });

  describe("GET /api/availability", () => {
    it("paramètre absent ou mal formé : 400", async () => {
      const { slot } = await makeCatalog();
      const missing = await availability(publicRequest("GET", "/api/availability?day=2027-01-18"), ctx());
      assert.equal(missing.status, 400);
      assert.equal((await slotsFor("2027-02-30", slot.id)).status, 400);
    });

    it("formule inconnue : 404, formule sur demande : FormulaNotBookable", async () => {
      const { request } = await makeCatalog();
      const unknown = await slotsFor(nextMonday(), "inconnue");
      assert.equal(unknown.status, 404);
      assert.equal((await readJson(unknown)).code, "FormulaNotFound");
      const notBookable = await slotsFor(nextMonday(), request.id);
      assert.equal((await readJson(notBookable)).code, "FormulaNotBookable");
    });

    it("jour passé ou fermé : 200 et aucun créneau", async () => {
      const { slot } = await makeCatalog();
      await makeRule(1, 480, 720);
      const past = await slotsFor(addDays(todayInZurich(), -7), slot.id);
      assert.deepEqual(await readJson(past), { slots: [] });
      const tuesday = await slotsFor(addDays(nextMonday(), 1), slot.id);
      assert.deepEqual(await readJson(tuesday), { slots: [] });
    });
  });
});
