import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { isBlogEnabled } from "@/lib/blog";
import { parseFaq, parseRichText } from "@/lib/richtext/schema";
import { ApiError, InvalidSettingValue, UnknownSetting } from "@/lib/http/errors";
import { REGISTRY } from "@/lib/settings/registry";
import { flag, getSettings, lines, setSettings } from "@/lib/settings/store";
import { prisma, resetDb } from "../helpers/db";

const BY = "admin@test.ch";

const PAGE_KEYS = [
  "home.hero.eyebrow", "home.places.onlineImage", "home.nutrition.step3Text", "home.steps.step4Title",
  "home.faq.items", "home.cta.image", "offers.launchNote", "offers.conditions.items",
  "about.timeline.step4Text", "about.values.title3", "about.gallery.image4", "about.cta.title",
  "contactPage.topics", "contactPage.mapEmbedUrl", "booking.successText", "legal.mentions",
  "legal.privacy", "legal.cgv",
];

describe("registre des réglages", () => {
  it("les clés sont uniques et les défauts valides pour leur type", () => {
    const keys = REGISTRY.map((d) => d.key);
    assert.equal(new Set(keys).size, keys.length);
    for (const d of REGISTRY) {
      if (d.maxLength !== undefined) assert.ok(d.default.length <= d.maxLength, d.key);
      if (d.type === "boolean") assert.ok(["true", "false"].includes(d.default), d.key);
      if (d.type === "image") assert.equal(d.default, "", d.key);
      if (d.type === "richtext") assert.ok(parseRichText(d.default), d.key);
      if (d.type === "faq") assert.ok(parseFaq(d.default).length > 0, d.key);
    }
  });

  it("déclare les clés transverses et celles des pages", () => {
    const keys = new Set(REGISTRY.map((d) => d.key));
    for (const k of ["brand.title", "pricing.launchUntil", "feature.blog", "seo.description", ...PAGE_KEYS]) {
      assert.ok(keys.has(k), k);
    }
    assert.equal(REGISTRY.find((d) => d.key === "home.faq.items")?.group, "Accueil");
    assert.equal(parseFaq(REGISTRY.find((d) => d.key === "home.faq.items")!.default).length, 4);
  });

  it("aucun défaut ne parle de domicile ni de Personal Trainer", () => {
    for (const d of REGISTRY) {
      assert.doesNotMatch(d.default, /domicile|Personal Trainer/i, d.key);
      assert.doesNotMatch(d.default, /—/, d.key);
    }
  });
});

describe("store des réglages", () => {
  beforeEach(resetDb);

  it("getSettings renvoie les défauts du registre", async () => {
    const s = await getSettings();
    assert.equal(Object.keys(s).length, REGISTRY.length);
    assert.equal(s["brand.title"], "Coach sportive & Nutrition");
    assert.equal(flag(s, "feature.blog"), false);
    assert.equal(flag(s, "feature.testimonials"), true);
  });

  it("une valeur vide reste vide", async () => {
    await setSettings({ "brand.credential": "" }, BY);
    const s = await getSettings();
    assert.equal(s["brand.credential"], "");
    const row = await prisma.setting.findUnique({ where: { key: "brand.credential" } });
    assert.equal(row?.updatedBy, BY);
  });

  it("refuse une clé inconnue en UnknownSetting sans rien écrire", async () => {
    await assert.rejects(
      setSettings({ "brand.title": "Coach", "brand.inconnu": "x" }, BY),
      (err: unknown) => err instanceof UnknownSetting && err instanceof ApiError && err.status === 400 && err.code === "UnknownSetting",
    );
    assert.equal(await prisma.setting.count(), 0);
  });

  it("refuse une date mal formée en InvalidSettingValue", async () => {
    for (const value of ["30.04.2027", "2027-02-30", ""]) {
      await assert.rejects(
        setSettings({ "pricing.launchUntil": value }, BY),
        (err: unknown) =>
          err instanceof InvalidSettingValue &&
          err instanceof ApiError &&
          err.status === 400 &&
          err.message === "Valeur invalide pour Fin du tarif de lancement.",
      );
    }
    await setSettings({ "pricing.launchUntil": "2027-05-31" }, BY);
    assert.equal((await getSettings())["pricing.launchUntil"], "2027-05-31");
  });

  it("contrôle booléens, longueur maximale et images", async () => {
    await assert.rejects(setSettings({ "feature.blog": "oui" }, BY), InvalidSettingValue);
    await assert.rejects(setSettings({ "brand.title": "x".repeat(61) }, BY), InvalidSettingValue);
    await assert.rejects(setSettings({ "brand.logo": "absent" }, BY), InvalidSettingValue);
    const media = await prisma.mediaFile.create({
      data: { id: "a".repeat(24), storedName: `${"a".repeat(24)}.png`, mime: "image/png", size: 1, width: 1, height: 1, createdBy: BY },
    });
    await setSettings({ "brand.logo": media.id, "feature.blog": "true", "brand.title": "x".repeat(60) }, BY);
    const s = await getSettings();
    assert.equal(s["brand.logo"], media.id);
    assert.equal(flag(s, "feature.blog"), true);
  });

  it("écrit tout ou rien", async () => {
    await assert.rejects(setSettings({ "brand.name": "Élo", "feature.blog": "1" }, BY), InvalidSettingValue);
    assert.equal(await prisma.setting.count(), 0);
  });

  it("nettoie le texte riche et la FAQ, et refuse un document invalide", async () => {
    const doc = {
      type: "doc",
      content: [{ type: "paragraph", extra: 1, content: [{ type: "text", text: "Bonjour" }] }],
    };
    await setSettings({ "legal.cgv": JSON.stringify(doc), "home.faq.items": "[]" }, BY);
    const s = await getSettings();
    assert.equal(s["legal.cgv"], JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Bonjour" }] }] }));
    assert.equal(s["home.faq.items"], "");
    await setSettings({ "legal.cgv": JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] }) }, BY);
    assert.equal((await getSettings())["legal.cgv"], "");
    await assert.rejects(setSettings({ "legal.cgv": "{pas du json" }, BY), InvalidSettingValue);
    await assert.rejects(setSettings({ "home.faq.items": JSON.stringify([{ q: "", a: "x" }]) }, BY), InvalidSettingValue);
  });

  it("écrit dans la transaction fournie", async () => {
    await assert.rejects(
      prisma.$transaction(async (tx) => {
        await setSettings({ "pricing.launchUntil": "2027-06-30" }, BY, tx);
        throw new Error("annulation");
      }),
    );
    assert.equal(await prisma.setting.count(), 0);
  });

  it("ignore une ligne dont la clé a quitté le registre", async () => {
    await prisma.setting.create({ data: { key: "ancien.reglage", value: "x", updatedBy: BY } });
    assert.equal((await getSettings())["ancien.reglage"], undefined);
  });

  it("lines découpe une liste en ignorant les lignes vides", async () => {
    await setSettings({ "contactPage.topics": "Sport\n\n  Nutrition \n" }, BY);
    assert.deepEqual(lines(await getSettings(), "contactPage.topics"), ["Sport", "Nutrition"]);
    assert.equal(lines(await getSettings(), "offers.conditions.items").length, 5);
  });

  it("le blog suit le réglage feature.blog", async () => {
    assert.equal(await isBlogEnabled(), false);
    await setSettings({ "feature.blog": "true" }, BY);
    assert.equal(await isBlogEnabled(), true);
  });
});
