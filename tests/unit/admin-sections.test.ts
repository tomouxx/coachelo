import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import type { MediaView } from "@/app/api/admin/media/view";
import { CONTENT_GROUPS, defsOf } from "@/components/admin/settings/load";
import { sectionHref, shownForFamily, shownForSetting, splitLabel, toSections } from "@/components/admin/settings/sections";
import { PHOTOS } from "@/components/site/photos";
import { REGISTRY } from "@/lib/settings/registry";

// Rangement de l'écran Contenu du site par partie, et photo montrée dans un
// champ d'image vide (specs/05 §6).

const defaults = Object.fromEntries(REGISTRY.map((d) => [d.key, d.default]));

function media(id: string): MediaView {
  return { id, url: `/media/${id}`, mime: "image/jpeg", width: 10, height: 10, size: 1, alt: `image ${id}`, createdAt: "" };
}

describe("parties de l'écran Contenu", () => {
  it("le libellé donne la partie et le champ", () => {
    assert.deepEqual(splitLabel("Lieux, photo en salle"), { section: "Lieux", field: "Photo en salle" });
    assert.deepEqual(splitLabel("Parcours, étape 1, titre"), { section: "Parcours", field: "Étape 1, titre" });
    assert.deepEqual(splitLabel("Mentions légales"), { section: "", field: "Mentions légales" });
  });

  it("l'accueil est rangé par scène, dans l'ordre de la page, chaque partie une seule fois", () => {
    const sections = toSections(defsOf(["Accueil"]));
    assert.deepEqual(
      sections.map((s) => s.title),
      ["Ouverture", "Manifeste", "Lieux", "Offres", "Nutrition", "À propos", "Témoignages", "Parcours", "Questions", "Appel final"],
    );
    assert.deepEqual(
      sections.map((s) => s.href),
      ["/#accueil", "/#manifeste", "/#lieux", "/#offres", "/#methode", "/#a-propos", "/#temoignages", "/#parcours", "/#faq", "/#reserver"],
    );
    assert.deepEqual(
      sections[1].fields.map((f) => f.label),
      ["Phrase", "Photo de gauche", "Photo de droite"],
    );
  });

  it("chaque réglage des pages a une partie et une adresse, sauf le référencement", () => {
    for (const def of defsOf(CONTENT_GROUPS)) {
      if (def.group === "Référencement" || def.group === "Pages légales") continue;
      assert.notEqual(splitLabel(def.label).section, "", def.key);
      assert.ok(sectionHref(def.key), def.key);
    }
    assert.equal(sectionHref("seo.title"), undefined);
    assert.equal(sectionHref("legal.cgv"), "/cgv");
  });
});

describe("photo montrée dans un champ d'image vide", () => {
  it("la photo de départ de l'emplacement", () => {
    assert.deepEqual(shownForSetting("home.hero.image", defaults, []), {
      src: PHOTOS.hero.src,
      alt: PHOTOS.hero.alt,
      note: "photo de départ",
    });
    assert.equal(shownForSetting("about.gallery.image1", defaults, []), undefined);
    assert.equal(shownForFamily("sport")?.src, PHOTOS["family-sport"].src);
    assert.equal(shownForFamily("a-la-carte"), undefined);
  });

  it("la réservation reprend la photo de l'appel final quand elle est téléversée", () => {
    assert.equal(shownForSetting("booking.image", defaults, [])?.src, PHOTOS.cta.src);
    const shown = shownForSetting("booking.image", { ...defaults, "home.cta.image": "abc" }, [media("abc")]);
    assert.deepEqual(shown, { src: "/media/abc", alt: "image abc", note: "photo de l'appel final de l'accueil" });
    // Image introuvable dans la photothèque : la photo de départ.
    assert.equal(shownForSetting("booking.image", { ...defaults, "home.cta.image": "zzz" }, [])?.src, PHOTOS.cta.src);
  });
});
