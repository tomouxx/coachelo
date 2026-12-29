import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  changePercent,
  cleanTag,
  countedPath,
  dayRange,
  deviceOf,
  isBot,
  niceMax,
  sourceLabel,
  sourceOf,
  summarize,
  trackingUrl,
  type AudienceRow,
} from "@/lib/audience/model";
import { addDays } from "@/lib/time/zurich";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

describe("countedPath", () => {
  it("garde les pages publiques, sans barre finale", () => {
    assert.equal(countedPath("/"), "/");
    assert.equal(countedPath("/offres/"), "/offres");
    assert.equal(countedPath("/offres/nutrition"), "/offres/nutrition");
    assert.equal(countedPath("/blog/bien-manger-en-hiver"), "/blog/bien-manger-en-hiver");
  });

  it("écarte le back-office, l'API et les adresses inconnues", () => {
    for (const path of ["/admin", "/admin/audience", "/api/health", "/offres/a-la-carte", "/n-existe-pas", "", "/blog/A B"]) {
      assert.equal(countedPath(path), null, path);
    }
    assert.equal(countedPath(`/blog/${"a".repeat(200)}`), null);
  });
});

describe("isBot et deviceOf", () => {
  it("reconnaît les robots et l'absence d'agent", () => {
    assert.equal(isBot(null), true);
    assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"), true);
    assert.equal(isBot("curl/8.4.0"), true);
    assert.equal(isBot("Mozilla/5.0 HeadlessChrome/131.0"), true);
    assert.equal(isBot(IPHONE), false);
    assert.equal(isBot(MAC), false);
  });

  it("téléphone ou ordinateur", () => {
    assert.equal(deviceOf(IPHONE), "mobile");
    assert.equal(deviceOf(MAC), "desktop");
    assert.equal(deviceOf(null), "desktop");
  });
});

describe("sourceOf", () => {
  const siteHost = "coachelo.ch";

  it("le mot-clé utm_source l'emporte sur le référent", () => {
    assert.equal(sourceOf({ utmSource: "Instagram", referrer: "www.google.ch", siteHost }), "instagram");
    assert.equal(sourceOf({ utmSource: "ig", siteHost }), "instagram");
    assert.equal(sourceOf({ utmSource: "Flyer Salle", siteHost }), "flyer-salle");
  });

  it("regroupe les référents connus", () => {
    assert.equal(sourceOf({ referrer: "l.instagram.com", siteHost }), "instagram");
    assert.equal(sourceOf({ referrer: "m.facebook.com", siteHost }), "facebook");
    assert.equal(sourceOf({ referrer: "www.google.ch", siteHost }), "google");
    assert.equal(sourceOf({ referrer: "www.bing.com", siteHost }), "bing");
    assert.equal(sourceOf({ referrer: "www.anatis-fitness.ch", siteHost }), "anatis-fitness.ch");
  });

  it("sans référent : accès direct, et le site lui-même n'est pas une provenance", () => {
    assert.equal(sourceOf({ siteHost }), "direct");
    assert.equal(sourceOf({ referrer: "pas un hôte", siteHost }), "direct");
    assert.equal(sourceOf({ referrer: "www.coachelo.ch", siteHost }), "");
    assert.equal(sourceOf({ referrer: "localhost", siteHost: "localhost" }), "");
    assert.equal(sourceLabel(""), "Non attribuée");
    assert.equal(sourceLabel("anatis-fitness.ch"), "anatis-fitness.ch");
  });

  it("cleanTag ne laisse que des caractères sûrs", () => {
    assert.equal(cleanTag("  Rentrée Janvier 2027 !"), "rentree-janvier-2027");
    assert.equal(cleanTag("<script>"), "script");
    assert.equal(cleanTag("a".repeat(100)).length, 60);
    assert.equal(cleanTag(undefined), "");
  });
});

function row(over: Partial<AudienceRow>): AudienceRow {
  return {
    day: "2027-01-10", path: "/", source: "direct", campaign: "", device: "mobile",
    views: 0, visits: 0, bookings: 0, contacts: 0, ...over,
  };
}

describe("summarize", () => {
  const rows = [
    row({ views: 10, visits: 6 }),
    row({ path: "/reservation", source: "instagram", campaign: "janvier", views: 5, visits: 4, bookings: 2 }),
    row({ day: "2027-01-11", path: "/offres", source: "instagram", campaign: "janvier", device: "desktop", views: 3, visits: 1 }),
    row({ day: "2027-01-11", path: "/contact", source: "", views: 2, contacts: 1 }),
    row({ day: "2027-01-01", views: 99, visits: 99 }),
  ];
  const days = dayRange("2027-01-10", "2027-01-12", addDays);
  const summary = summarize(rows, days);

  it("totaux de la période seulement", () => {
    assert.deepEqual(summary.totals, { visits: 11, views: 20, bookings: 2, contacts: 1 });
  });

  it("un point par jour, zéro compris", () => {
    assert.deepEqual(summary.days, [
      { day: "2027-01-10", visits: 10, views: 15 },
      { day: "2027-01-11", visits: 1, views: 5 },
      { day: "2027-01-12", visits: 0, views: 0 },
    ]);
  });

  it("provenances par visites décroissantes, la non attribuée gardée pour sa demande", () => {
    assert.deepEqual(
      summary.sources.map((s) => [s.label, s.visits, s.bookings, s.contacts]),
      [["Accès direct", 6, 0, 0], ["Instagram", 5, 2, 0], ["Non attribuée", 0, 0, 1]],
    );
  });

  it("campagnes, pages et appareils", () => {
    assert.deepEqual(summary.campaigns.map((c) => [c.label, c.visits, c.bookings]), [["janvier", 5, 2]]);
    assert.deepEqual(
      summary.pages.map((p) => [p.label, p.views]),
      [["Accueil", 10], ["Réservation", 5], ["Offres", 3], ["Contact", 2]],
    );
    assert.deepEqual(
      summary.devices.map((d) => [d.label, d.visits]),
      [["Téléphone et tablette", 10], ["Ordinateur", 1]],
    );
  });
});

describe("chiffres d'affichage", () => {
  it("changePercent", () => {
    assert.equal(changePercent(150, 100), 50);
    assert.equal(changePercent(50, 100), -50);
    assert.equal(changePercent(10, 0), null);
  });

  it("niceMax donne un haut d'axe rond et pair", () => {
    assert.deepEqual([0, 3, 5, 7, 9, 12, 45, 100, 130].map(niceMax), [4, 4, 6, 8, 10, 20, 60, 100, 200]);
  });

  it("trackingUrl", () => {
    assert.equal(
      trackingUrl("https://exemple.ch", { path: "/reservation", source: "instagram", campaign: "Rentrée janvier" }),
      "https://exemple.ch/reservation?utm_source=instagram&utm_medium=pub&utm_campaign=rentree-janvier",
    );
    assert.equal(trackingUrl("https://exemple.ch", { path: "/admin", source: "", campaign: "" }), "https://exemple.ch/");
  });
});
