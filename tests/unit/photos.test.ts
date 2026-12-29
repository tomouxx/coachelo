import { strict as assert } from "node:assert";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { familyPhoto, INHERITED_IMAGE, PHOTOS, settingPhoto, type PhotoSlot } from "@/components/site/photos";
import { REGISTRY } from "@/lib/settings/registry";
import { CATALOGUE_2027 } from "../../prisma/catalogue-2027";

// Photos de départ (specs/09 T8.5) : fichiers présents et légers, dimensions
// exactes, une photo par emplacement, textes alternatifs sobres.

const PUBLIC = join(process.cwd(), "public");
const PHOTO_DIR = join(PUBLIC, "photos");

/** Largeur et hauteur d'un JPEG, lues dans son segment SOF. */
function jpegSize(buf: Buffer): { width: number; height: number } {
  let i = 2;
  while (i < buf.length) {
    const marker = buf[i + 1];
    const length = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  throw new Error("segment SOF introuvable");
}

const HOME: PhotoSlot[] = ["hero", "manifesto-left", "manifesto-right", "place-gym", "place-outdoor", "place-online", "nutrition", "portrait", "cta"];
const FAMILIES: PhotoSlot[] = ["family-sport", "family-nutrition", "family-hybride"];

describe("photos de départ", () => {
  for (const [slot, photo] of Object.entries(PHOTOS)) {
    it(`${slot} : fichier présent, dimensions exactes, moins de 600 Ko`, () => {
      const file = join(PUBLIC, photo.src);
      const size = jpegSize(readFileSync(file));
      assert.deepEqual(size, { width: photo.width, height: photo.height });
      assert.ok(statSync(file).size <= 600 * 1024, `${photo.src} dépasse 600 Ko`);
      assert.ok(Math.max(size.width, size.height) <= 2000);
    });

    it(`${slot} : texte alternatif descriptif, sans tiret cadratin`, () => {
      assert.ok(photo.alt.length >= 20, photo.alt);
      assert.equal(photo.alt.includes("—"), false);
    });
  }

  it("le dossier ne contient que les photos utilisées et pèse moins de 6 000 Ko", () => {
    const files = readdirSync(PHOTO_DIR);
    const used = new Set(Object.values(PHOTOS).map((p) => p.src.replace("/photos/", "")));
    assert.deepEqual(files.sort(), [...used].sort());
    const total = files.reduce((sum, f) => sum + statSync(join(PHOTO_DIR, f)).size, 0);
    assert.ok(total < 6000 * 1024, `${total} octets`);
  });

  it("chaque emplacement a sa propre photo", () => {
    const srcs = Object.values(PHOTOS).map((p) => p.src);
    assert.equal(new Set(srcs).size, srcs.length);
    assert.equal(new Set(HOME.map((s) => PHOTOS[s].src)).size, HOME.length);
  });

  it("chaque photo de l'accueil et des ouvertures a sa photo de départ, la galerie n'en a pas", () => {
    const images = REGISTRY.filter((d) => d.type === "image" && d.group !== "Identité").map((d) => d.key);
    const without = images.filter((k) => settingPhoto(k) === undefined);
    assert.deepEqual(without, [1, 2, 3, 4].map((n) => `about.gallery.image${n}`));
    assert.equal(settingPhoto("constructor"), undefined);
  });

  it("une photo reprise d'un autre réglage désigne un réglage d'image existant", () => {
    const images = new Set(REGISTRY.filter((d) => d.type === "image").map((d) => d.key));
    for (const [key, { from }] of Object.entries(INHERITED_IMAGE)) {
      assert.ok(images.has(key), key);
      assert.ok(images.has(from), from);
    }
  });

  it("chaque famille du catalogue 2027 a sa photo, et aucune autre", () => {
    const slugs = CATALOGUE_2027.filter((f) => f.kind === "FAMILY").map((f) => f.slug);
    assert.deepEqual(slugs.map(familyPhoto), FAMILIES);
    assert.equal(familyPhoto("a-la-carte"), undefined);
    assert.equal(familyPhoto("constructor"), undefined);
  });
});
