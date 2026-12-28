import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { getPublishedPost } from "@/lib/blog";
import { prisma, resetDb } from "../helpers/db";

describe("blog", () => {
  beforeEach(resetDb);

  it("getPublishedPost ne renvoie jamais un brouillon", async () => {
    await prisma.blogPost.create({
      data: { slug: "brouillon", title: "Secret", excerpt: "Résumé caché", content: "<p>x</p>" },
    });
    await prisma.blogPost.create({
      data: { slug: "publie", title: "Public", excerpt: "Résumé", content: "<p>x</p>", published: true, publishedAt: new Date() },
    });
    assert.equal(await getPublishedPost("brouillon"), null);
    assert.equal(await getPublishedPost("absent"), null);
    assert.equal((await getPublishedPost("publie"))?.title, "Public");
  });
});
