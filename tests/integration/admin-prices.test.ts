import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import type { Formula } from "@prisma/client";
import { PUT } from "@/app/api/admin/prices/route";
import { GET as getHistory } from "@/app/api/admin/prices/[formulaId]/history/route";
import { POST as postRestore } from "@/app/api/admin/prices/[formulaId]/restore/route";
import { getSettings } from "@/lib/settings/store";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, readJson } from "../helpers/http";
import { makeCatalog } from "../helpers/seed";

type ErrorBody = { code: string; fields?: Record<string, string> };
type History = { id: string; launchPriceCents: number | null; fullPriceCents: number | null; changedBy: string }[];

function row(f: Formula, over: Record<string, unknown> = {}) {
  return {
    id: f.id,
    updatedAt: f.updatedAt.toISOString(),
    label: f.label,
    launchPriceCents: f.launchPriceCents,
    fullPriceCents: f.fullPriceCents,
    installments: f.installments,
    unit: f.unit,
    priceText: f.priceText,
    visible: f.visible,
    adminNote: f.adminNote,
    ...over,
  };
}

async function put(body: unknown): Promise<Response> {
  return PUT(await adminRequest("PUT", "/api/admin/prices", body), ctx());
}

async function snapshot() {
  return prisma.formula.findMany({ orderBy: { id: "asc" } });
}

describe("prix en lot", () => {
  beforeEach(resetDb);

  it("enregistre deux lignes et garde les prix d'avant dans l'historique", async () => {
    const { slot, request } = await makeCatalog();
    const res = await put({
      rows: [
        row(slot, { launchPriceCents: 13000, fullPriceCents: 16000 }),
        row(request, { label: "Pack de dix séances", adminNote: "Note" }),
      ],
    });
    assert.equal(res.status, 200);
    const body = await readJson<{ launchUntil: string; rows: { id: string; launchPriceCents: number; updatedAt: string }[] }>(res);
    assert.equal(body.launchUntil, "2027-04-30");
    assert.equal(body.rows.length, 2);
    assert.equal(body.rows[0].launchPriceCents, 13000);
    assert.notEqual(body.rows[0].updatedAt, slot.updatedAt.toISOString());

    const history = await prisma.priceHistory.findMany();
    assert.equal(history.length, 1);
    assert.deepEqual(
      [history[0].formulaId, history[0].launchPriceCents, history[0].fullPriceCents, history[0].changedBy],
      [slot.id, 12000, 15000, "admin@test.ch"],
    );
    const saved = await prisma.formula.findUniqueOrThrow({ where: { id: request.id } });
    assert.deepEqual([saved.label, saved.adminNote], ["Pack de dix séances", "Note"]);
  });

  it("Prix en lot : une ligne invalide parmi d'autres n'enregistre rien", async () => {
    const { offer, slot, request } = await makeCatalog();
    const third = await prisma.formula.create({ data: { offerId: offer.id, label: "Bon cadeau", priceText: "Au choix" } });
    const before = await snapshot();

    const pair = await put({ rows: [row(slot, { fullPriceCents: 99000 }), row(request, { fullPriceCents: null })] });
    assert.equal(pair.status, 400);
    assert.deepEqual(await snapshot(), before);
    assert.equal(await prisma.priceHistory.count(), 0);

    const res = await put({
      rows: [
        row(slot, { launchPriceCents: 1 }),
        row(request, { launchPriceCents: null, installments: 3 }),
        row(third, { priceText: "", fullPriceCents: null }),
      ],
    });
    assert.equal(res.status, 400);
    const body = await readJson<ErrorBody>(res);
    assert.equal(body.code, "PriceInvalid");
    assert.equal(body.fields?.[`rows.${request.id}.launchPriceCents`], "Renseigne les deux tarifs, ou aucun.");
    assert.equal(body.fields?.[`rows.${third.id}.priceText`], "Indique un prix ou un texte à afficher.");
    assert.equal(body.fields?.[`rows.${slot.id}.launchPriceCents`], undefined);
    assert.deepEqual(await snapshot(), before);
    assert.equal(await prisma.priceHistory.count(), 0);

    const hidden = await put({ rows: [row(third, { priceText: "", visible: false })] });
    assert.equal(hidden.status, 200);
    const monthly = await put({ rows: [row(third, { installments: 3 })] });
    assert.equal((await readJson<ErrorBody>(monthly)).fields?.[`rows.${third.id}.installments`], "Les mensualités demandent un prix.");
  });

  it("refuse une ligne modifiée ailleurs", async () => {
    const { slot } = await makeCatalog();
    const res = await put({ rows: [row(slot, { updatedAt: "2020-01-01T00:00:00.000Z", fullPriceCents: 1 })] });
    assert.equal(res.status, 409);
    assert.equal((await readJson<ErrorBody>(res)).code, "StaleData");
    assert.equal(await prisma.priceHistory.count(), 0);

    const missing = await put({ rows: [row(slot, { id: "inconnu" })] });
    assert.equal(missing.status, 404);
  });

  it("deux enregistrements simultanés de la même ligne : un seul passe, l'autre en StaleData", async () => {
    const { slot: created } = await makeCatalog();
    // updatedAt au passé : l'écriture suivante le change forcément, même dans la même milliseconde.
    const slot = await prisma.formula.update({ where: { id: created.id }, data: { updatedAt: new Date("2026-01-01T00:00:00Z") } });
    const first = await adminRequest("PUT", "/api/admin/prices", { rows: [row(slot, { launchPriceCents: 13000, fullPriceCents: 16000 })] });
    const second = await adminRequest("PUT", "/api/admin/prices", { rows: [row(slot, { launchPriceCents: 14000, fullPriceCents: 17000 })] });
    const [a, b] = await Promise.all([PUT(first, ctx()), PUT(second, ctx())]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    const history = await prisma.priceHistory.findMany();
    assert.equal(history.length, 1);
    assert.deepEqual([history[0].launchPriceCents, history[0].fullPriceCents], [12000, 15000]);
  });

  it("refuse une ligne modifiée depuis l'écran Offres entre la lecture et l'enregistrement", async () => {
    const { slot } = await makeCatalog();
    await prisma.formula.update({
      where: { id: slot.id },
      data: { label: "Renommée", updatedAt: new Date(slot.updatedAt.getTime() + 1000) },
    });
    const res = await put({ rows: [row(slot, { launchPriceCents: 13000, fullPriceCents: 16000 })] });
    assert.equal(res.status, 409);
    assert.equal(await prisma.priceHistory.count(), 0);
  });

  it("écrit la date et les prix ensemble, ou rien", async () => {
    const { slot } = await makeCatalog();
    const res = await put({ launchUntil: "2027-05-31", rows: [row(slot, { fullPriceCents: 17000 })] });
    assert.equal(res.status, 200);
    assert.equal((await readJson<{ launchUntil: string }>(res)).launchUntil, "2027-05-31");
    assert.equal((await getSettings())["pricing.launchUntil"], "2027-05-31");

    const fresh = await prisma.formula.findUniqueOrThrow({ where: { id: slot.id } });
    const bad = await put({ launchUntil: "2027-02-30", rows: [row(fresh, { fullPriceCents: 18000 })] });
    assert.equal(bad.status, 400);
    assert.equal((await getSettings())["pricing.launchUntil"], "2027-05-31");
    assert.equal((await prisma.formula.findUniqueOrThrow({ where: { id: slot.id } })).fullPriceCents, 17000);
    assert.equal(await prisma.priceHistory.count(), 1);
  });

  it("rétablit le prix précédent, puis annule la restauration", async () => {
    const { slot } = await makeCatalog();
    await put({ rows: [row(slot, { launchPriceCents: 13000, fullPriceCents: 16000 })] });

    const history = async () =>
      readJson<History>(await getHistory(await adminRequest("GET", `/api/admin/prices/${slot.id}/history`), ctx({ formulaId: slot.id })));
    const restore = async (historyId: string) =>
      postRestore(
        await adminRequest("POST", `/api/admin/prices/${slot.id}/restore`, { historyId }),
        ctx({ formulaId: slot.id }),
      );

    const first = await history();
    assert.equal(first.length, 1);
    const res = await restore(first[0].id);
    assert.equal(res.status, 200);
    const restored = await readJson<{ launchPriceCents: number; fullPriceCents: number }>(res);
    assert.deepEqual([restored.launchPriceCents, restored.fullPriceCents], [12000, 15000]);

    const second = await history();
    assert.equal(second.length, 2);
    assert.deepEqual([second[0].launchPriceCents, second[0].fullPriceCents], [13000, 16000]);
    await restore(second[0].id);
    const back = await prisma.formula.findUniqueOrThrow({ where: { id: slot.id } });
    assert.deepEqual([back.launchPriceCents, back.fullPriceCents], [13000, 16000]);
    assert.equal((await history()).length, 3);

    const foreign = await restore("inconnu");
    assert.equal(foreign.status, 404);
    const none = await getHistory(await adminRequest("GET", "/api/admin/prices/x/history"), ctx({ formulaId: "x" }));
    assert.equal(none.status, 404);
  });
});
