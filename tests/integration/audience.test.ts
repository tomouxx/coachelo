import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { POST as audience } from "@/app/api/audience/route";
import { loadAudience, recordHit } from "@/lib/audience/store";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { todayInZurich } from "@/lib/time/zurich";
import { prisma, resetDb } from "../helpers/db";
import { ctx, jsonRequest, publicRequest } from "../helpers/http";

const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";

let ipCounter = 0;
function post(body: unknown, headers: Record<string, string> = {}) {
  ipCounter += 1;
  return audience(
    publicRequest("POST", "/api/audience", body, {
      "user-agent": BROWSER,
      "x-forwarded-for": `198.51.100.${ipCounter}`,
      ...headers,
    }),
    ctx(),
  );
}

const view = { kind: "view", path: "/", entry: true, referrer: "l.instagram.com", utmSource: "", utmCampaign: "" };

describe("POST /api/audience", () => {
  beforeEach(resetDb);

  it("compte une visite puis les pages suivantes, sur la même ligne", async () => {
    assert.equal((await post(view)).status, 204);
    assert.equal((await post({ ...view, entry: false })).status, 204);
    assert.equal((await post({ ...view, path: "/reservation", entry: false })).status, 204);
    assert.equal((await post({ ...view, kind: "booking", path: "/reservation", entry: false })).status, 204);

    const today = todayInZurich();
    const rows = (await loadAudience(today, today)).sort((a, b) => a.path.localeCompare(b.path));
    assert.deepEqual(rows, [
      { day: today, path: "/", source: "instagram", campaign: "", device: "mobile", views: 2, visits: 1, bookings: 0, contacts: 0 },
      { day: today, path: "/reservation", source: "instagram", campaign: "", device: "mobile", views: 1, visits: 0, bookings: 1, contacts: 0 },
    ]);
  });

  it("la campagne et la provenance viennent des mots-clés de l'adresse", async () => {
    await post({ ...view, referrer: "", utmSource: "Facebook", utmCampaign: "Rentrée Janvier" });
    const [row] = await prisma.audienceDay.findMany();
    assert.equal(row.source, "facebook");
    assert.equal(row.campaign, "rentree-janvier");
  });

  it("ne compte ni robot, ni personne connectée au back-office, ni adresse inconnue", async () => {
    assert.equal((await post(view, { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" })).status, 204);
    assert.equal((await post(view, { cookie: `${SESSION_COOKIE}=nimporte` })).status, 204);
    assert.equal((await post({ ...view, path: "/admin/audience" })).status, 204);
    assert.equal((await post({ ...view, path: "/n-existe-pas" })).status, 204);
    assert.equal(await prisma.audienceDay.count(), 0);
  });

  it("refuse une autre origine et un corps invalide", async () => {
    const foreign = await audience(
      jsonRequest("POST", "/api/audience", view, { origin: "https://ailleurs.example", "user-agent": BROWSER }),
      ctx(),
    );
    assert.equal(foreign.status, 403);
    assert.equal((await post({ ...view, kind: "autre" })).status, 400);
    assert.equal(await prisma.audienceDay.count(), 0);
  });

  it("n'enregistre ni adresse IP ni agent utilisateur", async () => {
    await post(view);
    const [row] = await prisma.audienceDay.findMany();
    assert.deepEqual(Object.keys(row).sort(), [
      "bookings", "campaign", "contacts", "day", "device", "id", "path", "source", "views", "visits",
    ]);
  });
});

describe("recordHit", () => {
  beforeEach(resetDb);

  it("des passages simultanés ne se perdent pas", async () => {
    const hit = { day: "2027-01-10", path: "/", source: "direct", campaign: "", device: "desktop" as const, kind: "view" as const, entry: true };
    await Promise.all(Array.from({ length: 12 }, () => recordHit(hit)));
    const rows = await loadAudience("2027-01-10", "2027-01-10");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].views, 12);
    assert.equal(rows[0].visits, 12);
  });
});
