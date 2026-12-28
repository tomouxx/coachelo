import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import type { MessageView } from "@/app/api/admin/messages/view";
import { withSavedMessage } from "@/components/admin/activity/messages-list";

// Écran Messages après un « marquer comme traité » (constat J4-qualite-05).

const msg = (id: string, handled: boolean, createdAt: string): MessageView => ({
  id, firstName: "Léa", lastName: "", email: "lea@exemple.ch", phone: "", topic: "", message: "Bonjour", handled, createdAt,
});

const a = msg("a", false, "2027-01-02T10:00:00.000Z");
const b = msg("b", false, "2027-01-01T10:00:00.000Z");

describe("withSavedMessage", () => {
  it("sous le filtre « à traiter », un message traité quitte la liste", () => {
    assert.deepEqual(withSavedMessage([a, b], { ...a, handled: true }, true).map((m) => m.id), ["b"]);
  });

  it("sans filtre, un message traité reste et passe après les non traités", () => {
    const list = withSavedMessage([a, b], { ...a, handled: true }, false);
    assert.deepEqual(list.map((m) => [m.id, m.handled]), [["b", false], ["a", true]]);
  });

  it("sous le filtre, un message rouvert reste dans la liste", () => {
    assert.deepEqual(withSavedMessage([a, b], { ...b }, true).map((m) => m.id), ["a", "b"]);
  });
});
