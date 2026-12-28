import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { clientIpFrom } from "@/lib/security/rate-limit";

// Adresse de la visiteuse derrière les mandataires de l'hébergeur (specs/07 §4.1).

describe("clientIpFrom", () => {
  it("sans réglage, garde la première adresse (comportement d'origine)", () => {
    assert.equal(clientIpFrom("203.0.113.7, 198.51.100.9", undefined), "203.0.113.7");
  });

  it("avec un mandataire de confiance, lit la dernière adresse", () => {
    assert.equal(clientIpFrom("198.51.100.9", 1), "198.51.100.9");
    // Le client a écrit une fausse adresse : le mandataire a ajouté la vraie à la fin.
    assert.equal(clientIpFrom("203.0.113.7, 198.51.100.9", 1), "198.51.100.9");
    assert.equal(clientIpFrom("1.1.1.1, 2.2.2.2,203.0.113.7 , 2001:db8::1", 1), "2001:db8::1");
  });

  it("avec deux mandataires, lit l'avant-dernière adresse", () => {
    assert.equal(clientIpFrom("203.0.113.7, 198.51.100.9, 10.0.0.1", 2), "198.51.100.9");
  });

  it("ne déborde pas quand l'en-tête est plus court que prévu", () => {
    assert.equal(clientIpFrom("198.51.100.9", 3), "198.51.100.9");
  });

  it("rend « unknown » sans en-tête, et coupe une valeur trop longue", () => {
    assert.equal(clientIpFrom(null, 1), "unknown");
    assert.equal(clientIpFrom(" , ", 1), "unknown");
    assert.equal(clientIpFrom("a".repeat(80), 1).length, 45);
  });
});
