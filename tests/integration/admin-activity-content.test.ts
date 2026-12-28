import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { DELETE as deletePost, PATCH as patchPost } from "@/app/api/admin/blog/[id]/route";
import { GET as listPosts, POST as createPost } from "@/app/api/admin/blog/route";
import { DELETE as deleteMessage, PATCH as patchMessage } from "@/app/api/admin/messages/[id]/route";
import { listMessages, MAX_MESSAGES } from "@/app/api/admin/messages/view";
import { DELETE as deleteTestimonial, PATCH as patchTestimonial } from "@/app/api/admin/testimonials/[id]/route";
import { POST as createTestimonial } from "@/app/api/admin/testimonials/route";
import type { TestimonialView } from "@/app/api/admin/testimonials/view";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, readJson } from "../helpers/http";

async function message(firstName: string, handled: boolean, createdAt: string) {
  return prisma.contactMessage.create({
    data: { firstName, email: `${firstName.toLowerCase()}@exemple.ch`, message: "Bonjour,\nune question.", handled, createdAt: new Date(createdAt) },
  });
}

describe("API admin des messages", () => {
  beforeEach(resetDb);

  it("non traités d'abord, puis du plus récent au plus ancien", async () => {
    await message("Ancienne", false, "2027-01-01T10:00:00Z");
    await message("Traitee", true, "2027-01-05T10:00:00Z");
    await message("Recente", false, "2027-01-03T10:00:00Z");
    assert.deepEqual((await listMessages()).map((m) => m.firstName), ["Recente", "Ancienne", "Traitee"]);
    assert.equal(await prisma.contactMessage.count({ where: { handled: false } }), 2);
  });

  it("liste bornée à MAX_MESSAGES, non traités d'abord", async () => {
    await prisma.contactMessage.createMany({
      data: Array.from({ length: MAX_MESSAGES + 5 }, (_, i) => ({ firstName: `M${i}`, email: `m${i}@exemple.ch`, message: "Bonjour", handled: i < 5 })),
    });
    const list = await listMessages();
    assert.equal(list.length, MAX_MESSAGES);
    assert.ok(list.every((m) => !m.handled));
  });

  it("bascule handled, suppression, identifiant absent en 404", async () => {
    const m = await message("Lea", false, "2027-01-01T10:00:00Z");
    const res = await patchMessage(await adminRequest("PATCH", "/x", { handled: true }), ctx({ id: m.id }));
    assert.equal(res.status, 200);
    assert.equal((await readJson<{ handled: boolean }>(res)).handled, true);
    const back = await patchMessage(await adminRequest("PATCH", "/x", { handled: false }), ctx({ id: m.id }));
    assert.equal((await readJson<{ handled: boolean }>(back)).handled, false);
    assert.equal((await patchMessage(await adminRequest("PATCH", "/x", { handled: "oui" }), ctx({ id: m.id }))).status, 400);

    assert.equal((await deleteMessage(await adminRequest("DELETE", "/x"), ctx({ id: m.id }))).status, 200);
    assert.equal(await prisma.contactMessage.count(), 0);
    assert.equal((await patchMessage(await adminRequest("PATCH", "/x", { handled: true }), ctx({ id: m.id }))).status, 404);
  });
});

describe("API admin des témoignages", () => {
  beforeEach(resetDb);

  async function post(body: unknown) {
    return createTestimonial(await adminRequest("POST", "/api/admin/testimonials", body), ctx());
  }

  it("créé non publié, en fin de liste", async () => {
    const first = await post({ name: "Sophie", quote: "Un vrai déclic." });
    assert.equal(first.status, 201);
    const a = await readJson<TestimonialView>(first);
    assert.equal(a.published, false);
    assert.equal(a.program, "");
    const b = await readJson<TestimonialView>(await post({ name: "Nina", program: "Bilan", quote: "Merci pour tout." }));
    assert.equal(b.sortOrder, a.sortOrder + 1);
    assert.equal((await post({ name: "Eva", quote: "Bon.", published: true })).status, 400);
  });

  it("citation de 5 à 1 200 caractères, programme de 190 au plus", async () => {
    assert.equal((await post({ name: "Eva", quote: "Top" })).status, 400);
    assert.equal((await post({ name: "Eva", quote: "x".repeat(1201) })).status, 400);
    assert.equal((await post({ name: "Eva", program: "x".repeat(191), quote: "Très bien." })).status, 400);
    assert.equal((await post({ name: "", quote: "Très bien." })).status, 400);
  });

  it("publication, modification et suppression", async () => {
    const t = await readJson<TestimonialView>(await post({ name: "Sophie", quote: "Un vrai déclic." }));
    const res = await patchTestimonial(await adminRequest("PATCH", "/x", { published: true, quote: "Un déclic durable." }), ctx({ id: t.id }));
    assert.equal(res.status, 200);
    const after = await readJson<TestimonialView>(res);
    assert.equal(after.published, true);
    assert.equal(after.name, "Sophie");
    assert.equal(after.quote, "Un déclic durable.");
    assert.equal((await deleteTestimonial(await adminRequest("DELETE", "/x"), ctx({ id: t.id }))).status, 200);
    assert.equal((await deleteTestimonial(await adminRequest("DELETE", "/x"), ctx({ id: t.id }))).status, 404);
  });
});

describe("API admin du blog masqué", () => {
  beforeEach(resetDb);

  const article = { title: "Bien manger l'hiver", excerpt: "Résumé", content: "<p>Texte de l'article</p>" };

  it("rubrique désactivée : NotFound après la session", async () => {
    const res = await createPost(await adminRequest("POST", "/api/admin/blog", article), ctx());
    assert.equal(res.status, 404);
    assert.equal((await readJson(res)).code, "NotFound");
    assert.equal((await listPosts(await adminRequest("GET", "/api/admin/blog"), ctx())).status, 404);
    assert.equal(await prisma.blogPost.count(), 0);
  });

  it("rubrique active : création, slug dédoublonné, publication, suppression", async () => {
    await prisma.setting.create({ data: { key: "feature.blog", value: "true", updatedBy: "test" } });
    const first = await readJson<{ id: string; slug: string; published: boolean }>(
      await createPost(await adminRequest("POST", "/api/admin/blog", article), ctx()),
    );
    assert.equal(first.slug, "bien-manger-l-hiver");
    assert.equal(first.published, false);
    const second = await readJson<{ slug: string }>(await createPost(await adminRequest("POST", "/api/admin/blog", article), ctx()));
    assert.equal(second.slug, "bien-manger-l-hiver-2");

    const published = await patchPost(await adminRequest("PATCH", "/x", { published: true }), ctx({ id: first.id }));
    assert.equal(published.status, 200);
    assert.ok((await readJson<{ publishedAt: string | null }>(published)).publishedAt);

    const listed = await readJson<unknown[]>(await listPosts(await adminRequest("GET", "/api/admin/blog"), ctx()));
    assert.equal(listed.length, 2);
    assert.equal((await deletePost(await adminRequest("DELETE", "/x"), ctx({ id: first.id }))).status, 200);
    assert.equal((await deletePost(await adminRequest("DELETE", "/x"), ctx({ id: first.id }))).status, 404);
  });
});
