import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { beforeEach, describe, it } from "node:test";
import { POST as contact } from "@/app/api/contact/route";
import { POST as subscribe } from "@/app/api/newsletter/route";
import { GET as unsubscribe } from "@/app/api/newsletter/unsubscribe/route";
import { prisma, resetDb } from "../helpers/db";
import { ctx, publicRequest, readJson } from "../helpers/http";
import { clearOutbox, readOutbox } from "../helpers/outbox";

process.env.ADMIN_EMAILS = "elodie@exemple.ch";

let ipCounter = 0;
function freshIp(): string {
  ipCounter += 1;
  return `198.51.100.${ipCounter}`;
}

function postContact(body: unknown, ip = freshIp()) {
  return contact(publicRequest("POST", "/api/contact", body, { "x-forwarded-for": ip }), ctx());
}

function postNewsletter(body: unknown, ip = freshIp()) {
  return subscribe(publicRequest("POST", "/api/newsletter", body, { "x-forwarded-for": ip }), ctx());
}

function getUnsubscribe(query: string) {
  return unsubscribe(publicRequest("GET", `/api/newsletter/unsubscribe${query}`), ctx());
}

async function enableNewsletter(): Promise<void> {
  await prisma.setting.create({ data: { key: "feature.newsletter", value: "true", updatedBy: "test" } });
}

const message = {
  firstName: "Léa",
  lastName: "Martin",
  email: " Lea@Exemple.ch ",
  topic: "Coaching",
  message: "<script>alert(1)</script>\nMerci",
  consent: true,
};

interface Outboxed {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

describe("POST /api/contact", () => {
  beforeEach(async () => {
    await resetDb();
    clearOutbox();
  });

  it("message enregistré et notifié, valeurs échappées", async () => {
    const res = await postContact(message);
    assert.equal(res.status, 201);
    assert.deepEqual(await readJson(res), { ok: true });

    const rows = await prisma.contactMessage.findMany();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].email, "lea@exemple.ch");
    assert.equal(rows[0].phone, "");
    assert.equal(rows[0].handled, false);

    const mails = readOutbox<Outboxed>();
    assert.equal(mails.length, 1);
    // L'adresse de contact du back-office (valeur par défaut ici), puis ADMIN_EMAILS.
    assert.deepEqual(mails[0].to, ["contact@coachelo.ch", "elodie@exemple.ch"]);
    assert.equal(mails[0].replyTo, "lea@exemple.ch");
    assert.equal(mails[0].subject, "Nouveau message : Léa");
    assert.ok(mails[0].html.includes("&lt;script&gt;alert(1)&lt;/script&gt;<br>Merci"));
    assert.ok(!mails[0].html.includes("<script>"));
  });

  it("champ leurre rempli : 201 sans création ni e-mail", async () => {
    const res = await postContact({ ...message, website: "http://spam" });
    assert.equal(res.status, 201);
    assert.deepEqual(await readJson(res), { ok: true });
    assert.equal(await prisma.contactMessage.count(), 0);
    assert.equal(readOutbox().length, 0);
  });

  it("consentement absent : 400 sur le champ", async () => {
    const res = await postContact({ ...message, consent: false });
    assert.equal(res.status, 400);
    assert.ok((await readJson<{ fields: Record<string, string> }>(res)).fields.consent);
  });

  it("sixième envoi dans l'heure : 429", async () => {
    const ip = "192.0.2.60";
    for (let i = 0; i < 5; i += 1) assert.equal((await postContact({}, ip)).status, 400);
    assert.equal((await postContact(message, ip)).status, 429);
    assert.equal(await prisma.contactMessage.count(), 0);
  });
});

describe("newsletter", () => {
  beforeEach(resetDb);

  it("rubrique désactivée : 404 pour les deux routes", async () => {
    const res = await postNewsletter({ email: "lea@exemple.ch" });
    assert.equal(res.status, 404);
    assert.equal((await readJson(res)).code, "NotFound");
    assert.equal((await getUnsubscribe(`?token=${"a".repeat(64)}`)).status, 404);
    assert.equal(await prisma.newsletterSubscriber.count(), 0);
  });

  it("inscription : jeton de 64 caractères, même réponse pour une adresse déjà inscrite", async () => {
    await enableNewsletter();
    const first = await postNewsletter({ email: "Lea@Exemple.ch", website: "" });
    assert.equal(first.status, 201);
    assert.deepEqual(await readJson(first), { ok: true });
    const row = await prisma.newsletterSubscriber.findUniqueOrThrow({ where: { email: "lea@exemple.ch" } });
    assert.match(row.token, /^[a-f0-9]{64}$/);

    const again = await postNewsletter({ email: "lea@exemple.ch" });
    assert.equal(again.status, 201);
    assert.deepEqual(await readJson(again), { ok: true });
    assert.equal(await prisma.newsletterSubscriber.count(), 1);
  });

  it("champ leurre rempli : 201 sans inscription", async () => {
    await enableNewsletter();
    const res = await postNewsletter({ email: "lea@exemple.ch", website: "x" });
    assert.equal(res.status, 201);
    assert.equal(await prisma.newsletterSubscriber.count(), 0);
  });

  it("désinscription par jeton, puis réinscription", async () => {
    await enableNewsletter();
    await postNewsletter({ email: "lea@exemple.ch" });
    const { token } = await prisma.newsletterSubscriber.findUniqueOrThrow({ where: { email: "lea@exemple.ch" } });

    const res = await getUnsubscribe(`?token=${token}`);
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), "http://localhost:3000/?newsletter=desinscrite");
    const after = await prisma.newsletterSubscriber.findUniqueOrThrow({ where: { token } });
    assert.equal(after.unsubscribed, true);

    await postNewsletter({ email: "lea@exemple.ch" });
    const back = await prisma.newsletterSubscriber.findUniqueOrThrow({ where: { token } });
    assert.equal(back.unsubscribed, false);
  });

  it("désinscription refusée sans jeton valide, avec la même réponse", async () => {
    await enableNewsletter();
    await postNewsletter({ email: "lea@exemple.ch" });
    for (const query of ["", "?token=", "?token=abc", `?token=${"0".repeat(64)}`, "?email=lea@exemple.ch"]) {
      const res = await getUnsubscribe(query);
      assert.equal(res.status, 303, query);
      assert.equal(res.headers.get("location"), "http://localhost:3000/?newsletter=desinscrite");
    }
    const row = await prisma.newsletterSubscriber.findUniqueOrThrow({ where: { email: "lea@exemple.ch" } });
    assert.equal(row.unsubscribed, false);
  });

  it("aucune route de désinscription par adresse e-mail", () => {
    const dir = join(process.cwd(), "src", "app", "api", "newsletter");
    const routes = readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts"))
      .map((f) => f.split(sep).join("/"))
      .sort();
    assert.deepEqual(routes, ["route.ts", "unsubscribe/route.ts"]);
  });
});
