import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { parsePriceInput } from "@/lib/catalog/pricing";
import { PriceInvalid } from "@/lib/http/errors";

describe("saisie d'un prix en francs", () => {
  it("convertit les écritures admises en centimes", () => {
    const cases: [string, number | null][] = [
      ["", null],
      ["   ", null],
      ["1200", 120000],
      ["1 200", 120000],
      ["1\u00A0200", 120000],
      ["1\u202F200", 120000],
      ["1'200.50", 120050],
      ["1200,5", 120050],
      ["22,50", 2250],
      ["22,5", 2250],
      ["1200 CHF", 120000],
      ["28 chf", 2800],
      ["0", 0],
      ["100000", 10_000_000],
    ];
    for (const [text, expected] of cases) assert.equal(parsePriceInput(text), expected, text);
  });

  it("refuse un texte, un négatif, trop de décimales ou un montant trop grand", () => {
    for (const text of ["abc", "-5", "1200.555", "12.", "1.2.3", "100000.01", "1000000"]) {
      assert.throws(() => parsePriceInput(text), PriceInvalid, text);
    }
  });
});
