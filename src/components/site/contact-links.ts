import type { Settings } from "@/lib/settings/types";

// Coordonnées affichées (specs/06 §2.4, US-22). Un réglage vide n'affiche
// rien, et aucune valeur de repli n'existe.

export interface ContactLink {
  kind: "address" | "email" | "phone" | "instagram" | "hours";
  label: string;
  href?: string;
}

function instagramLink(value: string): ContactLink | null {
  if (!value.startsWith("https://")) return null;
  let account: string | undefined;
  try {
    account = new URL(value).pathname.split("/").filter(Boolean).pop();
  } catch {
    return null;
  }
  if (!account) return null;
  return { kind: "instagram", label: `@${account}`, href: value };
}

export function contactLinks(s: Settings): ContactLink[] {
  const value = (key: string) => (s[key] ?? "").trim();
  const links: ContactLink[] = [];

  const address = value("contact.address");
  if (address) links.push({ kind: "address", label: address });

  const email = value("contact.email");
  if (email) links.push({ kind: "email", label: email, href: `mailto:${email}` });

  const phone = value("contact.phone");
  if (phone) links.push({ kind: "phone", label: phone, href: `tel:${phone.replace(/\s+/g, "")}` });

  const instagram = instagramLink(value("contact.instagram"));
  if (instagram) links.push(instagram);

  const hours = value("contact.hours");
  if (hours) links.push({ kind: "hours", label: hours });

  return links;
}
