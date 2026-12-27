import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/admin/media/[id]/route";
import { GET as LIST, POST } from "@/app/api/admin/media/route";
import { GET as SERVE } from "@/app/media/[id]/route";
import { setSettings } from "@/lib/settings/store";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, jsonRequest, readJson, sessionCookie } from "../helpers/http";
import { makePng } from "../helpers/images";
import { makeAdmin } from "../helpers/seed";

const SITE = process.env.SITE_URL!;

type Media = { id: string; url: string; mime: string; width: number; height: number; size: number; alt: string };
type ErrorBody = { code: string; error: string; fields?: Record<string, string> };

async function upload(
  bytes: Uint8Array | null,
  name = "photo.png",
  alt?: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  const user = (await prisma.user.findFirst()) ?? (await makeAdmin());
  const form = new FormData();
  if (bytes) form.append("file", new Blob([new Uint8Array(bytes)], { type: "image/png" }), name);
  if (alt !== undefined) form.append("alt", alt);
  const req = new NextRequest(new URL("/api/admin/media", SITE), {
    method: "POST",
    body: form,
    headers: { origin: SITE, cookie: await sessionCookie(user), ...headers },
  });
  return POST(req, ctx());
}

describe("API des médias", () => {
  beforeEach(resetDb);

  it("téléverse un PNG puis le sert avec les en-têtes de specs/05 §8.4", async () => {
    const png = makePng(64, 48);
    const res = await upload(png, "portrait.png", " Élodie en salle ");
    assert.equal(res.status, 201);
    const media = await readJson<Media>(res);
    assert.match(media.id, /^[a-f0-9]{24}$/);
    assert.deepEqual(
      { ...media, id: "" },
      { id: "", url: `/media/${media.id}`, mime: "image/png", width: 64, height: 48, size: png.length, alt: "Élodie en salle" },
    );
    const row = await prisma.mediaFile.findUniqueOrThrow({ where: { id: media.id } });
    assert.equal(row.createdBy, "admin@test.ch");

    const served = await SERVE(jsonRequest("GET", media.url), ctx({ id: media.id }));
    assert.equal(served.status, 200);
    assert.equal(served.headers.get("content-type"), "image/png");
    assert.equal(served.headers.get("content-length"), String(png.length));
    assert.equal(served.headers.get("cache-control"), "public, max-age=31536000, immutable");
    assert.equal(served.headers.get("x-content-type-options"), "nosniff");
    assert.equal(served.headers.get("content-disposition"), "inline");
  });

  it("refuse un fichier HTML renommé en .png, sans rien écrire", async () => {
    const html = new TextEncoder().encode("<!doctype html><script>alert(1)</script>");
    const res = await upload(html, "photo.png");
    assert.equal(res.status, 415);
    assert.equal((await readJson<ErrorBody>(res)).code, "UnsupportedMedia");
    assert.equal(await prisma.mediaFile.count(), 0);
  });

  it("refuse un fichier texte nommé photo.png", async () => {
    const res = await upload(new TextEncoder().encode("bonjour"), "photo.png");
    assert.equal(res.status, 415);
  });

  it("refuse une requête sans fichier et une description trop longue", async () => {
    const missing = await upload(null, "x", "Description");
    assert.equal(missing.status, 400);
    assert.equal((await readJson<ErrorBody>(missing)).fields?.file, "Choisis une image.");
    const long = await upload(makePng(10, 10), "a.png", "x".repeat(191));
    assert.equal(long.status, 400);
    assert.ok((await readJson<ErrorBody>(long)).fields?.alt);
  });

  it("refuse un corps annoncé de plus de 4 500 000 octets sans le lire", async () => {
    const res = await upload(makePng(10, 10), "a.png", undefined, { "content-length": "4500001" });
    assert.equal(res.status, 413);
    assert.equal((await readJson<ErrorBody>(res)).code, "MediaTooLarge");
  });

  it("liste les médias du plus récent au plus ancien", async () => {
    const first = await readJson<Media>(await upload(makePng(10, 10)));
    await prisma.mediaFile.update({ where: { id: first.id }, data: { createdAt: new Date(Date.now() - 60_000) } });
    const second = await readJson<Media>(await upload(makePng(20, 20)));
    const res = await LIST(await adminRequest("GET", "/api/admin/media"), ctx());
    const list = await readJson<Media[]>(res);
    assert.deepEqual(list.map((m) => m.id), [second.id, first.id]);
  });

  it("modifie la description", async () => {
    const media = await readJson<Media>(await upload(makePng(10, 10)));
    const res = await PATCH(await adminRequest("PATCH", media.url, { alt: " Logo " }), ctx({ id: media.id }));
    assert.equal(res.status, 200);
    assert.equal((await readJson<Media>(res)).alt, "Logo");
    const tooLong = await PATCH(await adminRequest("PATCH", media.url, { alt: "x".repeat(191) }), ctx({ id: media.id }));
    assert.equal(tooLong.status, 400);
  });

  it("renvoie 404 pour un identifiant ../x", async () => {
    assert.equal((await SERVE(jsonRequest("GET", "/media/x"), ctx({ id: "../x" }))).status, 404);
    const del = await DELETE(await adminRequest("DELETE", "/api/admin/media/x"), ctx({ id: "../x" }));
    assert.equal(del.status, 404);
    const patch = await PATCH(await adminRequest("PATCH", "/api/admin/media/x", { alt: "" }), ctx({ id: "../x" }));
    assert.equal(patch.status, 404);
  });

  it("refuse de supprimer un logo utilisé (MediaInUse), puis le supprime une fois retiré", async () => {
    const media = await readJson<Media>(await upload(makePng(10, 10)));
    await setSettings({ "brand.logo": media.id }, "admin@test.ch");
    const refused = await DELETE(await adminRequest("DELETE", media.url), ctx({ id: media.id }));
    assert.equal(refused.status, 409);
    const body = await readJson<ErrorBody>(refused);
    assert.equal(body.code, "MediaInUse");
    assert.equal(body.error, "Cette image est encore utilisée : Identité, Logo.");

    await setSettings({ "brand.logo": "" }, "admin@test.ch");
    const res = await DELETE(await adminRequest("DELETE", media.url), ctx({ id: media.id }));
    assert.equal(res.status, 200);
    assert.equal(await prisma.mediaFile.count(), 0);
    assert.ok(!existsSync(path.resolve(process.env.UPLOAD_DIR!, `${media.id}.png`)));
  });
});
