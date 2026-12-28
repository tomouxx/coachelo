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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Adresse de contact saisie dans Identité, ou `null` si elle est vide ou mal formée. */
export async function contactEmail(): Promise<string | null> {
  const value = ((await getSettings())["contact.email"] ?? "").trim().toLowerCase();
  return EMAIL.test(value) ? value : null;
}

/**
 * Destinataires des notifications : l'adresse de contact du back-office, puis
 * celles de `ADMIN_EMAILS`, sans doublon. Changer l'adresse dans Identité
 * suffit donc à déplacer les notifications. Liste vide : aucune n'est envoyée.
 */
export async function adminRecipients(): Promise<string[]> {
  const contact = await contactEmail();
  const extra = getEnv().ADMIN_EMAILS.map((e) => e.toLowerCase());
  return [...new Set(contact ? [contact, ...extra] : extra)];
}
