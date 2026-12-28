import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { hostRedirects } from "../../next.config.mjs";

// Redirection de l'autre nom du domaine vers l'adresse de SITE_URL.

describe("hostRedirects", () => {
  it("renvoie www vers le domaine nu", () => {
    assert.deepEqual(hostRedirects("https://coachelo.ch"), [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.coachelo\\.ch" }],
        destination: "https://coachelo.ch/:path*",
        permanent: true,
      },
    ]);
  });

  it("renvoie le domaine nu vers www quand SITE_URL porte le www", () => {
    const [rule] = hostRedirects("https://www.coachelo.ch");
    assert.equal(rule.has[0].value, "coachelo\\.ch");
    assert.equal(rule.destination, "https://www.coachelo.ch/:path*");
  });

  it("ne pose aucune règle en local ni sans adresse", () => {
    assert.deepEqual(hostRedirects("http://localhost:3100"), []);
    assert.deepEqual(hostRedirects(undefined), []);
    assert.deepEqual(hostRedirects("pas une adresse"), []);
  });
});
