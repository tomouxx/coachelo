import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { prisma, resetDb } from "../helpers/db";
import { makeCatalog } from "../helpers/seed";

const urls = async () => (await sitemap()).map((e) => e.url);

describe("plan du site et robots", () => {
  beforeEach(resetDb);

  it("liste les pages publiques et les familles visibles, sans le blog masqué", async () => {
    const { family } = await makeCatalog();
    await prisma.offerFamily.create({ data: { slug: "nutrition", name: "Nutrition", tagline: "", visible: false } });
    await prisma.blogPost.create({
      data: { slug: "article", title: "Article", excerpt: "", content: "", published: true },
    });
    const list = await urls();
    assert.ok(list.includes("http://localhost:3000/"));
    assert.ok(list.includes("http://localhost:3000/contact"));
    assert.ok(list.includes(`http://localhost:3000/offres/${family.slug}`));
    assert.ok(!list.includes("http://localhost:3000/offres/nutrition"));
    assert.ok(!list.some((u) => u.includes("/blog")));
  });

  it("ajoute les articles publiés quand le blog est activé", async () => {
    await prisma.setting.create({ data: { key: "feature.blog", value: "true", updatedBy: "test" } });
    await prisma.blogPost.createMany({
      data: [
        { slug: "publie", title: "Publié", excerpt: "", content: "", published: true },
        { slug: "brouillon", title: "Brouillon", excerpt: "", content: "" },
      ],
    });
    const list = await urls();
    assert.ok(list.includes("http://localhost:3000/blog/publie"));
    assert.ok(!list.includes("http://localhost:3000/blog/brouillon"));
  });

  it("robots interdit /admin et /api", () => {
    const r = robots();
    assert.deepEqual(r.rules, { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] });
    assert.equal(r.sitemap, "http://localhost:3000/sitemap.xml");
  });
});
