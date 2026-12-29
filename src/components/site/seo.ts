import type { Metadata } from "next";
import { mediaUrl } from "@/lib/media/store";
import type { Settings } from "@/lib/settings/types";

// Référencement (specs/06 §2.6) : validation des moteurs, description des
// pages et données structurées. Rien n'est inventé : une valeur absente des
// réglages n'apparaît pas.

const CODE = /^[A-Za-z0-9_-]{8,120}$/;
const DESCRIPTION_MAX = 160;

/**
 * Code de validation d'un moteur de recherche. Accepte le code seul, la
 * balise `<meta … content="…">` entière ou la forme `nom=code` d'un
 * enregistrement DNS. Renvoie `null` si rien d'exploitable n'est saisi.
 */
export function verificationCode(value: string | undefined): string | null {
  const raw = (value ?? "").trim();
  const fromTag = /content\s*=\s*["']([^"']*)["']/i.exec(raw)?.[1];
  const code = (fromTag ?? raw.replace(/^[a-z0-9.-]+=/i, "")).trim();
  return CODE.test(code) ? code : null;
}

/** Balises de validation Google et Bing, ou `undefined` sans code saisi. */
export function verificationMeta(s: Settings): Metadata["verification"] {
  const google = verificationCode(s["seo.googleVerification"]);
  const bing = verificationCode(s["seo.bingVerification"]);
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

/**
 * Description d'une page tirée d'un de ses textes : espaces réduits, coupée
 * au mot avant 160 caractères. `undefined` pour un texte vide, et la page
 * garde alors la description du site.
 */
export function metaDescription(text: string | undefined): string | undefined {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return undefined;
  if (clean.length <= DESCRIPTION_MAX) return clean;
  const cut = clean.slice(0, DESCRIPTION_MAX - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?·-]+$/, "")}…`;
}

function instagramUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Données structurées schema.org de l'activité : le site (`WebSite`) et
 * l'entreprise locale (`LocalBusiness`), reliés par leur identifiant.
 */
export function businessJsonLd(s: Settings, siteUrl: string): Record<string, unknown> {
  const base = siteUrl.replace(/\/+$/, "");
  const value = (key: string) => (s[key] ?? "").trim();
  const absolute = (path: string | null) => (path ? `${base}${path}` : undefined);
  const instagram = instagramUrl(value("contact.instagram"));
  const name = value("brand.name");
  const title = value("brand.title");

  const business = {
    "@type": "LocalBusiness",
    "@id": `${base}/#activite`,
    name: [name, title].filter(Boolean).join(" · "),
    url: `${base}/`,
    description: value("seo.description") || undefined,
    image: absolute(mediaUrl(value("home.hero.image"))),
    logo: absolute(mediaUrl(value("brand.logo"))),
    email: value("contact.email") || undefined,
    telephone: value("contact.phone") || undefined,
    address: value("contact.address") || undefined,
    founder: name ? { "@type": "Person", name, jobTitle: title || undefined } : undefined,
    sameAs: instagram ? [instagram] : undefined,
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#site`,
        url: `${base}/`,
        name: name || undefined,
        inLanguage: "fr-CH",
        publisher: { "@id": business["@id"] },
      },
      business,
    ],
  };
}

/** Sérialisation sûre pour une balise `<script type="application/ld+json">`. */
export function jsonLdText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
