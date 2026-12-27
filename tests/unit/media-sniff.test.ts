import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { sniffImage } from "@/lib/media/sniff";
import { ApiError, UnsupportedMedia } from "@/lib/http/errors";
import { saveUpload } from "@/lib/media/store";
import { GIF, makeJpeg, makePng, makeWebpVp8, makeWebpVp8l, makeWebpVp8x, SVG } from "../helpers/images";

describe("media-sniff", () => {
  it("reconnaît un PNG avec ses dimensions", () => {
    assert.deepEqual(sniffImage(makePng(640, 480)), { mime: "image/png", ext: "png", width: 640, height: 480 });
  });

  it("reconnaît un JPEG après des segments APP0 et DQT, y compris progressif", () => {
    assert.deepEqual(sniffImage(makeJpeg(1200, 800)), { mime: "image/jpeg", ext: "jpg", width: 1200, height: 800 });
    assert.deepEqual(sniffImage(makeJpeg(300, 200, 0xc2))?.width, 300);
  });

  it("ignore les marqueurs C4, C8 et CC, qui ne sont pas des SOF", () => {
    assert.equal(sniffImage(makeJpeg(300, 200, 0xc4)), null);
  });

  it("reconnaît les trois variantes de WebP", () => {
    const expected = { mime: "image/webp", ext: "webp", width: 2400, height: 1600 };
    assert.deepEqual(sniffImage(makeWebpVp8x(2400, 1600)), expected);
    assert.deepEqual(sniffImage(makeWebpVp8l(2400, 1600)), expected);
    assert.deepEqual(sniffImage(makeWebpVp8(2400, 1600)), expected);
  });

  it("refuse SVG, GIF, un fichier vide et un fichier tronqué", () => {
    assert.equal(sniffImage(SVG), null);
    assert.equal(sniffImage(GIF), null);
    assert.equal(sniffImage(new Uint8Array()), null);
    assert.equal(sniffImage(makePng(10, 10).subarray(0, 20)), null);
    assert.equal(sniffImage(makeJpeg(10, 10).subarray(0, 30)), null);
    assert.equal(sniffImage(makeWebpVp8x(10, 10).subarray(0, 26)), null);
  });

  it("refuse des dimensions nulles ou supérieures à 8000 pixels", () => {
    assert.equal(sniffImage(makePng(0, 10)), null);
    assert.equal(sniffImage(makePng(8001, 10)), null);
    assert.equal(sniffImage(makeJpeg(10, 0)), null);
    assert.equal(sniffImage(makeWebpVp8x(9000, 10)), null);
    assert.ok(sniffImage(makePng(8000, 8000)));
  });

  it("un SVG téléversé est refusé en UnsupportedMedia", async () => {
    await assert.rejects(
      saveUpload({ bytes: SVG, by: "admin@test.ch" }),
      (err: unknown) => err instanceof UnsupportedMedia && err instanceof ApiError && err.status === 415 && err.code === "UnsupportedMedia",
    );
  });
});
