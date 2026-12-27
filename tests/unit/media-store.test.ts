import { strict as assert } from "node:assert";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, it, mock } from "node:test";
import { GET } from "@/app/media/[id]/route";
import { ApiError, MediaInUse, MediaTooLarge } from "@/lib/http/errors";
import { deleteMedia, findMediaUsage, MAX_UPLOAD_BYTES, mediaUrl, saveUpload } from "@/lib/media/store";
import { setSettings } from "@/lib/settings/store";
import { prisma, resetDb } from "../helpers/db";
import { jsonRequest, readJson } from "../helpers/http";
import { makePng } from "../helpers/images";

const BY = "admin@test.ch";
const uploads = () => path.resolve(process.env.UPLOAD_DIR!);

function get(id: string): Promise<Response> {
  return GET(jsonRequest("GET", `/media/${id}`), { params: Promise.resolve({ id }) });
}

describe("stockage des médias", () => {
  beforeEach(resetDb);

  it("enregistre un PNG puis le sert avec les en-têtes de specs/05 §8.4", async () => {
    const png = makePng(40, 30);
    const saved = await saveUpload({ bytes: png, alt: " Portrait ", by: BY });
    assert.match(saved.id, /^[a-f0-9]{24}$/);
    assert.deepEqual(
      { ...saved, id: undefined },
      { id: undefined, url: `/media/${saved.id}`, mime: "image/png", width: 40, height: 30, size: png.length, alt: "Portrait" },
    );
    const row = await prisma.mediaFile.findUniqueOrThrow({ where: { id: saved.id } });
    assert.equal(row.storedName, `${saved.id}.png`);
    assert.equal(row.createdBy, BY);
    assert.ok(!readdirSync(uploads()).some((f) => f.endsWith(".tmp")));

    const res = await get(saved.id);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "image/png");
    assert.equal(res.headers.get("content-length"), String(png.length));
    assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("content-disposition"), "inline");
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), png);
  });

  it("renvoie 404 pour un identifiant invalide, absent ou sans fichier", async () => {
    assert.equal((await get("../x")).status, 404);
    assert.equal((await get("a".repeat(24))).status, 404);
    await prisma.mediaFile.create({
      data: { id: "b".repeat(24), storedName: `${"b".repeat(24)}.png`, mime: "image/png", size: 1, width: 1, height: 1, createdBy: BY },
    });
    assert.equal((await get("b".repeat(24))).status, 404);
    await prisma.mediaFile.create({
      data: { id: "c".repeat(24), storedName: "../etc/passwd", mime: "image/png", size: 1, width: 1, height: 1, createdBy: BY },
    });
    assert.equal((await get("c".repeat(24))).status, 404);
  });

  it("rend une erreur inattendue en 500 journalisé, par handle()", async () => {
    const error = mock.method(console, "error", () => {});
    try {
      const res = await GET(jsonRequest("GET", "/media/x"), { params: Promise.reject(new Error("panne")) });
      assert.equal(res.status, 500);
      assert.equal((await readJson(res)).code, "Internal");
      assert.deepEqual(error.mock.calls[0].arguments, ["[api]", "GET", "/media/x", "Error"]);
    } finally {
      error.mock.restore();
    }
  });

  it("refuse un fichier de plus de 4 Mo", async () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(makePng(10, 10));
    await assert.rejects(
      saveUpload({ bytes: big, by: BY }),
      (err: unknown) => err instanceof MediaTooLarge && err instanceof ApiError && err.status === 413,
    );
  });

  it("refuse de supprimer un logo utilisé, puis supprime la ligne et le fichier", async () => {
    const saved = await saveUpload({ bytes: makePng(10, 10), by: BY });
    await setSettings({ "brand.logo": saved.id }, BY);
    assert.deepEqual(await findMediaUsage(saved.id), ["Identité, Logo"]);
    await assert.rejects(deleteMedia(saved.id), (err: unknown) =>
      err instanceof MediaInUse &&
      err instanceof ApiError &&
      err.status === 409 &&
      err.message === "Cette image est encore utilisée : Identité, Logo.",
    );
    await setSettings({ "brand.logo": "" }, BY);
    await deleteMedia(saved.id);
    assert.equal(await prisma.mediaFile.count(), 0);
    assert.equal(existsSync(path.join(uploads(), `${saved.id}.png`)), false);
  });

  it("mediaUrl renvoie null pour un identifiant vide", () => {
    assert.equal(mediaUrl(""), null);
    assert.equal(mediaUrl(null), null);
    assert.equal(mediaUrl("abc"), "/media/abc");
  });
});
