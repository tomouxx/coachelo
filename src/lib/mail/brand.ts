// Marque des e-mails, lue dans les réglages et dans SITE_URL (specs/04 §6).
import { getEnv } from "@/lib/env";
import { getSettings } from "@/lib/settings/store";
import type { MailBrand } from "./templates";

export async function getMailBrand(): Promise<MailBrand> {
  const s = await getSettings();
  return {
    name: s["brand.name"] ?? "",
    title: s["brand.title"] ?? "",
    address: s["contact.address"] ?? "",
    siteUrl: getEnv().SITE_URL,
  };
}

/** Adresses de `ADMIN_EMAILS`. Liste vide : aucune notification n'est envoyée. */
export function adminRecipients(): string[] {
  return getEnv().ADMIN_EMAILS;
}
