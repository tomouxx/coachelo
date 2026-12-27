import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { getTransport, sendMail, setTransportForTests } from "@/lib/mail";
import { clearOutbox, readOutbox } from "../helpers/outbox";

const message = { to: "lea@exemple.ch", subject: "Objet", html: "<p>x</p>", text: "x", replyTo: "a@b.ch" };

describe("sendMail", () => {
  beforeEach(clearOutbox);
  afterEach(() => setTransportForTests(null));

  it("transport fake : un fichier JSON horodaté dans OUTBOX_DIR", async () => {
    assert.equal(getTransport().name, "fake");
    assert.equal(await sendMail(message), true);
    const files = readdirSync(process.env.OUTBOX_DIR!);
    assert.equal(files.length, 1);
    assert.match(files[0], /^\d{8}T\d{9}Z-[0-9a-f]{8}\.json$/);
    const [written] = readOutbox();
    assert.deepEqual(
      { ...written, sentAt: undefined },
      { ...message, sentAt: undefined },
    );
    assert.equal(typeof written.sentAt, "string");
  });

  it("un transport qui lève : false, sans exception", async () => {
    const logged: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => void logged.push(args);
    setTransportForTests({
      name: "smtp",
      send: async () => {
        throw new Error("boom lea@exemple.ch");
      },
    });
    try {
      assert.equal(await sendMail(message), false);
    } finally {
      console.error = original;
    }
    assert.equal(logged.length, 1);
    assert.ok(!JSON.stringify(logged).includes("lea@exemple.ch"));
  });
});
