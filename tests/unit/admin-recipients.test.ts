import { strict as assert } from "node:assert";
import { after, before, describe, it } from "node:test";
import { resetDb } from "../helpers/db";

// Destinataires des notifications : l'adresse de contact du back-office, puis ADMIN_EMAILS.

process.env.ADMIN_EMAILS = "Elodie@Exemple.ch, admin@exemple.ch";

describe("adminRecipients", () => {
  let brand: typeof import("@/lib/mail/brand");
  let settings: typeof import("@/lib/settings/store");
  before(async () => {
    await resetDb();
    brand = await import("@/lib/mail/brand");
    settings = await import("@/lib/settings/store");
  });
  after(async () => {
    await resetDb();
  });

  it("place l'adresse de contact en tête, sans doublon et en minuscules", async () => {
    await settings.setSettings({ "contact.email": "Coachelo.ch@Gmail.com" }, "test");
    assert.deepEqual(await brand.adminRecipients(), ["coachelo.ch@gmail.com", "elodie@exemple.ch", "admin@exemple.ch"]);
    assert.equal(await brand.contactEmail(), "coachelo.ch@gmail.com");
    await settings.setSettings({ "contact.email": "elodie@exemple.ch" }, "test");
    assert.deepEqual(await brand.adminRecipients(), ["elodie@exemple.ch", "admin@exemple.ch"]);
  });

  it("sans adresse de contact, garde ADMIN_EMAILS", async () => {
    await settings.setSettings({ "contact.email": "" }, "test");
    assert.equal(await brand.contactEmail(), null);
    assert.deepEqual(await brand.adminRecipients(), ["elodie@exemple.ch", "admin@exemple.ch"]);
  });
});
