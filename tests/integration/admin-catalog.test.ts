import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { PATCH as patchFamily } from "@/app/api/admin/families/[id]/route";
import { POST as postOffer } from "@/app/api/admin/offers/route";
import { DELETE as deleteOffer, PATCH as patchOffer } from "@/app/api/admin/offers/[id]/route";
import { POST as postFormula } from "@/app/api/admin/formulas/route";
import { DELETE as deleteFormula, PATCH as patchFormula } from "@/app/api/admin/formulas/[id]/route";
import { POST as postReorder } from "@/app/api/admin/catalog/reorder/route";
import { getAdminCatalog } from "@/lib/catalog/admin-views";
import { slugify } from "@/lib/utils";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, readJson } from "../helpers/http";
import { makeCatalog } from "../helpers/seed";

type ErrorBody = { code: string; fields?: Record<string, string> };

async function book(formulaId: string) {
  return prisma.booking.create({
    data: {
      kind: "REQUEST",
      formulaId,
      offerName: "Coaching en salle",
      formulaLabel: "Pack",
      priceTier: "LAUNCH",
      firstName: "Léa",
      lastName: "Test",
      email: "lea@test.ch",
      phone: "",
    },
  });
}

describe("API du catalogue", () => {
  beforeEach(resetDb);

  it("dérive le slug d'une offre créée et le dédoublonne", async () => {
    const { family } = await makeCatalog();
    assert.equal(slugify("Coaching en salle"), "coaching-en-salle");
    assert.equal(slugify("  Équilibre & forme !"), "equilibre-forme");

    const res = await postOffer(
      await adminRequest("POST", "/api/admin/offers", {
        familyId: family.id,
        name: "Coaching en salle",
        includes: ["Bilan", " ", "Programme"],
        places: ["ONLINE", "GYM"],
      }),
      ctx(),
    );
    assert.equal(res.status, 201);
    const offer = await readJson<{ slug: string; sortOrder: number; includes: string[]; places: string[] }>(res);
    assert.equal(offer.slug, "coaching-en-salle-2");
    assert.equal(offer.sortOrder, 1);
    assert.deepEqual(offer.includes, ["Bilan", "Programme"]);
    assert.deepEqual(offer.places, ["GYM", "ONLINE"]);

    const third = await readJson<{ slug: string }>(
      await postOffer(
        await adminRequest("POST", "/api/admin/offers", { familyId: family.id, name: "Coaching en salle" }),
        ctx(),
      ),
    );
    assert.equal(third.slug, "coaching-en-salle-3");
  });

  it("clé inconnue ou non modifiable (slug) : 400 ValidationFailed, rien n'est écrit", async () => {
    const { offer, family } = await makeCatalog();
    const res = await patchOffer(
      await adminRequest("PATCH", `/api/admin/offers/${offer.id}`, { slug: "autre", name: "Renommée" }),
      ctx({ id: offer.id }),
    );
    assert.equal(res.status, 400);
    assert.equal((await readJson<{ code: string }>(res)).code, "ValidationFailed");
    assert.equal((await prisma.offer.findUniqueOrThrow({ where: { id: offer.id } })).slug, "coaching-en-salle");
    const fam = await patchFamily(
      await adminRequest("PATCH", `/api/admin/families/${family.id}`, { slug: "autre" }),
      ctx({ id: family.id }),
    );
    assert.equal(fam.status, 400);
  });

  it("refuse une description qui n'est pas un document de texte riche", async () => {
    const { offer } = await makeCatalog();
    const res = await patchOffer(
      await adminRequest("PATCH", `/api/admin/offers/${offer.id}`, { description: "<p>html</p>" }),
      ctx({ id: offer.id }),
    );
    assert.equal(res.status, 400);
    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Bonjour" }] }] };
    const ok = await patchOffer(
      await adminRequest("PATCH", `/api/admin/offers/${offer.id}`, { description: JSON.stringify(doc) }),
      ctx({ id: offer.id }),
    );
    assert.equal(ok.status, 200);
    assert.equal((await readJson<{ description: string }>(ok)).description, JSON.stringify(doc));
  });

  it("refuse une formule mise en avant ou d'entrée prise ailleurs", async () => {
    const { family, offer, slot } = await makeCatalog();
    const other = await prisma.offerFamily.create({ data: { slug: "nutrition", name: "Nutrition", tagline: "" } });
    const res = await patchFamily(
      await adminRequest("PATCH", `/api/admin/families/${other.id}`, { entryFormulaId: slot.id }),
      ctx({ id: other.id }),
    );
    assert.equal(res.status, 400);
    assert.ok((await readJson<ErrorBody>(res)).fields?.entryFormulaId);

    const ok = await patchFamily(
      await adminRequest("PATCH", `/api/admin/families/${family.id}`, {
        entryFormulaId: slot.id,
        accent: "sage",
        visible: false,
      }),
      ctx({ id: family.id }),
    );
    const body = await readJson<{ entryFormulaId: string; accent: string; visible: boolean; kind: string }>(ok);
    assert.equal(ok.status, 200);
    assert.deepEqual([body.entryFormulaId, body.accent, body.visible, body.kind], [slot.id, "sage", false, "FAMILY"]);
    const kind = await patchFamily(await adminRequest("PATCH", `/api/admin/families/${family.id}`, { kind: "CARTE" }), ctx({ id: family.id }));
    assert.equal(kind.status, 400);

    const foreign = await prisma.offer.create({
      data: { familyId: other.id, slug: "bilan", name: "Bilan", format: "", includes: "" },
    });
    const bad = await patchOffer(
      await adminRequest("PATCH", `/api/admin/offers/${foreign.id}`, { featuredFormulaId: slot.id }),
      ctx({ id: foreign.id }),
    );
    assert.equal(bad.status, 400);
    assert.equal((await readJson<{ id: string }>(await patchOffer(
      await adminRequest("PATCH", `/api/admin/offers/${offer.id}`, { featuredFormulaId: slot.id }),
      ctx({ id: offer.id }),
    ))).id, offer.id);
  });

  it("refuse une formule SLOT sans durée et applique la règle des prix", async () => {
    const { offer, request } = await makeCatalog();
    const slot = await postFormula(
      await adminRequest("POST", "/api/admin/formulas", { offerId: offer.id, label: "Essai", bookingMode: "SLOT", priceText: "Offerte" }),
      ctx(),
    );
    assert.equal(slot.status, 400);
    assert.equal((await readJson<ErrorBody>(slot)).fields?.durationMin !== undefined, true);

    const half = await postFormula(
      await adminRequest("POST", "/api/admin/formulas", { offerId: offer.id, label: "Moitié", launchPriceCents: 1000 }),
      ctx(),
    );
    assert.equal(half.status, 400);
    assert.equal((await readJson<ErrorBody>(half)).code, "PriceInvalid");

    const ok = await postFormula(
      await adminRequest("POST", "/api/admin/formulas", {
        offerId: offer.id,
        label: "Essai",
        bookingMode: "SLOT",
        durationMin: 45,
        priceText: "Offerte",
      }),
      ctx(),
    );
    assert.equal(ok.status, 201);
    assert.equal((await readJson<{ sortOrder: number }>(ok)).sortOrder, 2);

    const toSlot = await patchFormula(
      await adminRequest("PATCH", `/api/admin/formulas/${request.id}`, { bookingMode: "SLOT" }),
      ctx({ id: request.id }),
    );
    assert.equal(toSlot.status, 400);
    const note = await patchFormula(
      await adminRequest("PATCH", `/api/admin/formulas/${request.id}`, { adminNote: "À revoir" }),
      ctx({ id: request.id }),
    );
    assert.equal((await readJson<{ adminNote: string }>(note)).adminNote, "À revoir");
    assert.equal(await prisma.priceHistory.count(), 0);
  });

  it("un prix modifié depuis l'écran Offres passe par l'historique, garde updatedAt", async () => {
    const { slot } = await makeCatalog();
    const patch = (body: unknown) =>
      adminRequest("PATCH", `/api/admin/formulas/${slot.id}`, body).then((req) => patchFormula(req, ctx({ id: slot.id })));

    const res = await patch({ launchPriceCents: 13000, fullPriceCents: 16000, updatedAt: slot.updatedAt.toISOString() });
    assert.equal(res.status, 200);
    const history = await prisma.priceHistory.findMany();
    assert.equal(history.length, 1);
    assert.deepEqual(
      [history[0].formulaId, history[0].launchPriceCents, history[0].fullPriceCents, history[0].changedBy],
      [slot.id, 12000, 15000, "admin@test.ch"],
    );

    const stale = await patch({ fullPriceCents: 18000, updatedAt: "2026-01-01T00:00:00.000Z" });
    assert.equal(stale.status, 409);
    assert.equal((await readJson<{ code: string }>(stale)).code, "StaleData");
    assert.equal(await prisma.priceHistory.count(), 1);
  });

  it("refuse de supprimer une formule ou une offre réservée", async () => {
    const { offer, slot, request } = await makeCatalog();
    await book(request.id);
    const res = await deleteFormula(await adminRequest("DELETE", `/api/admin/formulas/${request.id}`), ctx({ id: request.id }));
    assert.equal(res.status, 409);
    assert.equal((await readJson<ErrorBody>(res)).code, "CatalogItemInUse");
    const offerRes = await deleteOffer(await adminRequest("DELETE", `/api/admin/offers/${offer.id}`), ctx({ id: offer.id }));
    assert.equal(offerRes.status, 409);

    const ok = await deleteFormula(await adminRequest("DELETE", `/api/admin/formulas/${slot.id}`), ctx({ id: slot.id }));
    assert.equal(ok.status, 200);
    assert.equal(await prisma.formula.count({ where: { id: slot.id } }), 0);

    const missing = await deleteFormula(await adminRequest("DELETE", "/api/admin/formulas/x"), ctx({ id: "x" }));
    assert.equal(missing.status, 404);
  });

  it("échange deux voisins et ne change rien en bout de liste", async () => {
    const { offer, slot, request } = await makeCatalog();
    const third = await prisma.formula.create({
      data: { offerId: offer.id, label: "Trois", priceText: "x", sortOrder: 7 },
    });
    const move = (id: string, direction: string) =>
      adminRequest("POST", "/api/admin/catalog/reorder", { kind: "formula", id, direction }).then((r) => postReorder(r, ctx()));

    const end = await move(third.id, "down");
    assert.equal(end.status, 200);
    assert.deepEqual(await readJson(end), [
      { id: slot.id, sortOrder: 0 },
      { id: request.id, sortOrder: 1 },
      { id: third.id, sortOrder: 2 },
    ]);

    const up = await readJson<{ id: string }[]>(await move(third.id, "up"));
    assert.deepEqual(up.map((i) => i.id), [slot.id, third.id, request.id]);
    const catalog = await getAdminCatalog();
    assert.deepEqual(catalog[0].offers[0].formulas.map((f) => f.id), [slot.id, third.id, request.id]);

    const missing = await move("inconnu", "up");
    assert.equal(missing.status, 404);
  });
});
