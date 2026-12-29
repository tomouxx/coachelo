import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  businessJsonLd,
  jsonLdText,
  metaDescription,
  verificationCode,
  verificationMeta,
} from "@/components/site/seo";

describe("verificationCode", () => {
  it("accepte le code seul, la balise entière ou la forme DNS", () => {
    const code = "aBc123_-xyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456";
    assert.equal(verificationCode(` ${code} `), code);
    assert.equal(verificationCode(`<meta name="google-site-verification" content="${code}" />`), code);
    assert.equal(verificationCode(`google-site-verification=${code}`), code);
    assert.equal(verificationCode(`<meta name='msvalidate.01' content='0123456789ABCDEF0123456789ABCDEF'>`), "0123456789ABCDEF0123456789ABCDEF");
  });

  it("refuse le vide et ce qui n'est pas un code", () => {
    assert.equal(verificationCode(undefined), null);
    assert.equal(verificationCode("   "), null);
    assert.equal(verificationCode("court"), null);
    assert.equal(verificationCode('"><script>alert(1)</script>'), null);
    assert.equal(verificationCode('<meta name="google-site-verification" content="">'), null);
  });
});

describe("verificationMeta", () => {
  it("rien sans code saisi", () => {
    assert.equal(verificationMeta({ "seo.googleVerification": "", "seo.bingVerification": "" }), undefined);
  });

  it("Google et Bing chacun dans sa balise", () => {
    assert.deepEqual(
      verificationMeta({ "seo.googleVerification": "google-code-123", "seo.bingVerification": "ABCDEF0123456789" }),
      { google: "google-code-123", other: { "msvalidate.01": "ABCDEF0123456789" } },
    );
    assert.deepEqual(verificationMeta({ "seo.googleVerification": "google-code-123" }), { google: "google-code-123" });
  });
});

describe("metaDescription", () => {
  it("texte vide : la page garde la description du site", () => {
    assert.equal(metaDescription(undefined), undefined);
    assert.equal(metaDescription(" \n "), undefined);
  });

  it("réduit les espaces et garde un texte court tel quel", () => {
    assert.equal(metaDescription("  Sport,\n nutrition,  ou les deux. "), "Sport, nutrition, ou les deux.");
  });

  it("coupe au mot avant 160 caractères", () => {
    const long = "Un accompagnement sur mesure pour retrouver de l'énergie, ".repeat(5);
    const cut = metaDescription(long) ?? "";
    assert.ok(cut.length <= 160, String(cut.length));
    assert.ok(cut.endsWith("…"));
    assert.ok(long.startsWith(cut.slice(0, -1)));
    assert.ok(!cut.slice(0, -1).endsWith(" "));
  });
});

describe("businessJsonLd", () => {
  const settings = {
    "brand.name": "Élodie Duhayon",
    "brand.title": "Coach sportive & Nutrition",
    "brand.logo": "logo1",
    "home.hero.image": "",
    "seo.description": "Coaching sportif et nutrition à Cugy.",
    "contact.email": "contact@exemple.ch",
    "contact.phone": "",
    "contact.address": "Cugy, Suisse",
    "contact.instagram": "https://www.instagram.com/exemple",
  };

  it("décrit le site et l'activité, reliés par leur identifiant", () => {
    const data = businessJsonLd(settings, "https://exemple.ch/");
    const [site, business] = data["@graph"] as Record<string, unknown>[];
    assert.equal(data["@context"], "https://schema.org");
    assert.equal(site["@type"], "WebSite");
    assert.equal(site.url, "https://exemple.ch/");
    assert.deepEqual(site.publisher, { "@id": "https://exemple.ch/#activite" });
    assert.equal(business["@type"], "LocalBusiness");
    assert.equal(business.name, "Élodie Duhayon · Coach sportive & Nutrition");
    assert.equal(business.logo, "https://exemple.ch/media/logo1");
    assert.equal(business.address, "Cugy, Suisse");
    assert.deepEqual(business.sameAs, ["https://www.instagram.com/exemple"]);
  });

  it("un réglage vide n'apparaît pas dans les données", () => {
    const text = jsonLdText(businessJsonLd({ ...settings, "contact.instagram": "exemple", "contact.email": " " }, "https://exemple.ch"));
    const business = (JSON.parse(text)["@graph"] as Record<string, unknown>[])[1];
    for (const key of ["telephone", "image", "email", "sameAs"]) assert.ok(!(key in business), key);
  });

  it("le texte ne peut pas fermer la balise script", () => {
    const text = jsonLdText(businessJsonLd({ ...settings, "brand.name": "</script><b>" }, "https://exemple.ch"));
    assert.ok(!text.includes("<"));
    assert.equal((JSON.parse(text)["@graph"] as Record<string, { name?: string }>[])[0].name, "</script><b>");
  });
});
