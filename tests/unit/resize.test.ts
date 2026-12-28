import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { RESIZE_MODES, scaledSize } from "@/components/admin/fields/resize";

describe("réduction des images", () => {
  it("réduit à la largeur maximale en gardant les proportions", () => {
    assert.deepEqual(scaledSize(4800, 3200, 2400), { width: 2400, height: 1600 });
    assert.deepEqual(scaledSize(1200, 300, 600), { width: 600, height: 150 });
  });

  it("n'agrandit jamais une petite image", () => {
    assert.deepEqual(scaledSize(800, 600, 2400), { width: 800, height: 600 });
  });

  it("suit les modes photo et logo de specs/05 §8.1", () => {
    assert.deepEqual(RESIZE_MODES.photo, { maxWidth: 2400, keepAlpha: false, maxBytes: 4 * 1024 * 1024 });
    assert.deepEqual(RESIZE_MODES.logo, { maxWidth: 600, keepAlpha: true, maxBytes: 1024 * 1024 });
  });
});
