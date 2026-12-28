import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { listBookings } from "@/app/api/admin/bookings/view";
import { listMessages } from "@/app/api/admin/messages/view";
import { dashboardCounters } from "@/components/admin/activity/dashboard";
import { filtersFromParams, messageFiltersFromParams, toBookingFilters } from "@/components/admin/activity/filters";
import { addDays, todayInZurich, zurichToUtc } from "@/lib/time/zurich";
import { prisma, resetDb } from "../helpers/db";

// Chaque compteur du tableau de bord vaut le nombre de lignes de la liste que
// son lien ouvre, lue comme la lisent les pages Réservations et Messages.

const person = { firstName: "Léa", lastName: "Martin", email: "lea@exemple.ch", phone: "0790000000" };
const base = { offerName: "Coaching en salle", formulaLabel: "Séance", priceCents: 12000, priceTier: "LAUNCH", ...person };

async function slot(status: string, inDays: number) {
  const day = addDays(todayInZurich(), inDays);
  return prisma.booking.create({
    data: { ...base, kind: "SLOT", status, day, startMin: 600, durationMin: 60, startsAt: zurichToUtc(day, 600), endsAt: zurichToUtc(day, 660) },
  });
}

async function request(status: string) {
  return prisma.booking.create({ data: { ...base, kind: "REQUEST", status, message: "Bonjour" } });
}

async function message(handled: boolean) {
  return prisma.contactMessage.create({ data: { firstName: "Léa", email: "lea@exemple.ch", message: "Bonjour", handled } });
}

/** Lignes de la liste ouverte par `href`, lues comme les pages du back-office. */
async function rowsBehind(href: string, today: string): Promise<number> {
  const url = new URL(href, "http://localhost");
  const params = Object.fromEntries(url.searchParams);
  if (url.pathname === "/admin/reservations") return (await listBookings(toBookingFilters(filtersFromParams(params), today))).length;
  if (url.pathname === "/admin/messages") return (await listMessages(messageFiltersFromParams(params))).length;
  throw new Error(`lien inattendu : ${href}`);
}

describe("compteurs du tableau de bord", () => {
  beforeEach(resetDb);

  it("chaque compteur vaut le nombre de lignes de la liste liée", async () => {
    await slot("PENDING", 2);
    await slot("PENDING", 20);
    await slot("CONFIRMED", 1);
    await slot("CONFIRMED", 3);
    await slot("CONFIRMED", 6);
    await slot("CONFIRMED", 7);
    await slot("CONFIRMED", 12);
    await slot("CONFIRMED", -3);
    await slot("CANCELLED", 2);
    await request("PENDING");
    await request("PENDING");
    await request("PENDING");
    await request("CONFIRMED");
    await message(false);
    await message(false);
    await message(true);

    const today = todayInZurich();
    const counters = await dashboardCounters(today);
    assert.deepEqual(
      counters.map((c) => [c.label, c.value]),
      [
        ["Rendez-vous en attente", 2],
        ["Demandes en attente", 3],
        ["Rendez-vous confirmés, 7 prochains jours", 3],
        ["Messages à traiter", 2],
      ],
    );
    for (const c of counters) {
      assert.equal(c.value, await rowsBehind(c.href, today), `${c.label} (${c.href})`);
    }
  });

  it("les liens portent leurs filtres dans l'URL", async () => {
    const hrefs = (await dashboardCounters(todayInZurich())).map((c) => c.href);
    assert.deepEqual(hrefs, [
      "/admin/reservations?onglet=rendez-vous&statut=PENDING",
      "/admin/reservations?onglet=demandes&statut=PENDING",
      "/admin/reservations?onglet=rendez-vous&statut=CONFIRMED&periode=7j",
      "/admin/messages?statut=a-traiter",
    ]);
  });

  it("à zéro sur une base vide, comme les listes", async () => {
    const today = todayInZurich();
    for (const c of await dashboardCounters(today)) {
      assert.equal(c.value, 0, c.label);
      assert.equal(await rowsBehind(c.href, today), 0, c.label);
    }
  });
});
