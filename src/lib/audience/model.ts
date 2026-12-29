// Mesure d'audience, partie pure (specs/07 §7.1) : ce qui est compté, sous
// quel nom, et les totaux affichés dans le back-office. Aucun identifiant de
// visiteuse n'existe : tout est un compteur par jour.

export type Device = "mobile" | "desktop";
export type HitKind = "view" | "booking" | "contact";

/** Une ligne de compteurs, telle qu'en base. */
export interface AudienceRow {
  day: string;
  path: string;
  source: string;
  campaign: string;
  device: string;
  views: number;
  visits: number;
  bookings: number;
  contacts: number;
}

const STATIC_PATHS = new Set([
  "/",
  "/offres",
  "/a-propos",
  "/contact",
  "/reservation",
  "/mentions-legales",
  "/confidentialite",
  "/cgv",
  "/blog",
]);
// Pages de famille (specs/06 §1, règle 1) et articles du blog.
const DYNAMIC_PATH = /^\/(?:offres\/(?:sport|nutrition|hybride)|blog\/[a-z0-9]+(?:-[a-z0-9]+)*)$/;
const MAX_PATH = 120;

/** Chemin public compté, sans barre finale, ou `null` pour toute autre adresse. */
export function countedPath(pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path.length > MAX_PATH) return null;
  return STATIC_PATHS.has(path) || DYNAMIC_PATH.test(path) ? path : null;
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|node-fetch|axios|scrapy/i;

/** Robot déclaré dans l'agent utilisateur, ou agent absent. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent);
}

export function deviceOf(userAgent: string | null): Device {
  return /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent ?? "") ? "mobile" : "desktop";
}

/** Mot-clé d'adresse (`utm_*`) réduit à des minuscules, chiffres, points et tirets. */
export function cleanTag(value: string | undefined, max = 60): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max);
}

// Du plus précis au plus large : le premier motif reconnu donne la source.
const KNOWN_SOURCES: [RegExp, string][] = [
  [/(^|\.)instagram\.com$|^ig$|^instagram$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^fb$|^facebook$|^meta$/, "facebook"],
  [/(^|\.)google\.[a-z.]+$|^google$/, "google"],
  [/(^|\.)bing\.com$|^bing$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)ecosia\.org$/, "ecosia"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^linkedin$/, "linkedin"],
  [/(^|\.)(tiktok\.com)$|^tiktok$/, "tiktok"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, "youtube"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^whatsapp$/, "whatsapp"],
  [/(^|\.)(local\.ch|search\.ch)$/, "local.ch"],
];

function known(value: string): string | null {
  return KNOWN_SOURCES.find(([pattern]) => pattern.test(value))?.[1] ?? null;
}

/** Nom d'hôte d'un référent, sans `www.`, ou "" s'il est vide ou illisible. */
export function referrerHost(value: string | undefined): string {
  const host = cleanTag(value, 100);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host.replace(/^www\./, "") : "";
}

/**
 * Provenance d'une visite. Le mot-clé `utm_source` l'emporte sur le référent.
 * Sans l'un ni l'autre, la visite est « direct ». Un référent du site
 * lui-même ne dit rien de la provenance : "" (non attribuée).
 */
export function sourceOf(input: { utmSource?: string; referrer?: string; siteHost: string }): string {
  const utm = cleanTag(input.utmSource);
  if (utm) return known(utm) ?? utm;
  const own = input.siteHost.replace(/^www\./, "");
  if (cleanTag(input.referrer, 100).replace(/^www\./, "") === own) return "";
  const host = referrerHost(input.referrer);
  if (!host) return "direct";
  return known(host) ?? host.slice(0, 60);
}

const SOURCE_LABELS: Record<string, string> = {
  "": "Non attribuée",
  direct: "Accès direct",
  instagram: "Instagram",
  facebook: "Facebook",
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  ecosia: "Ecosia",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
  "local.ch": "local.ch",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

const PAGE_LABELS: Record<string, string> = {
  "/": "Accueil",
  "/offres": "Offres",
  "/offres/sport": "Offres Sport",
  "/offres/nutrition": "Offres Nutrition",
  "/offres/hybride": "Offres Hybride",
  "/a-propos": "À propos",
  "/contact": "Contact",
  "/reservation": "Réservation",
  "/mentions-legales": "Mentions légales",
  "/confidentialite": "Confidentialité",
  "/cgv": "Conditions générales",
  "/blog": "Blog",
};

export function pageLabel(path: string): string {
  return PAGE_LABELS[path] ?? path;
}

export interface Totals {
  visits: number;
  views: number;
  bookings: number;
  contacts: number;
}

export interface Breakdown extends Totals {
  key: string;
  label: string;
}

export interface AudienceSummary {
  totals: Totals;
  /** Un point par jour de la période, jours sans visite compris. */
  days: { day: string; visits: number; views: number }[];
  sources: Breakdown[];
  campaigns: Breakdown[];
  pages: Breakdown[];
  devices: Breakdown[];
}

const ZERO: Totals = { visits: 0, views: 0, bookings: 0, contacts: 0 };

function add(into: Totals, row: Totals): void {
  into.visits += row.visits;
  into.views += row.views;
  into.bookings += row.bookings;
  into.contacts += row.contacts;
}

function groupBy(
  rows: AudienceRow[],
  keyOf: (row: AudienceRow) => string | null,
  labelOf: (key: string) => string,
  rank: (b: Breakdown) => number,
): Breakdown[] {
  const groups = new Map<string, Breakdown>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key === null) continue;
    const group = groups.get(key) ?? { key, label: labelOf(key), ...ZERO };
    add(group, row);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => rank(b) - rank(a) || a.label.localeCompare(b.label, "fr"));
}

/**
 * Totaux et répartitions d'une période. `days` donne les jours à afficher,
 * dans l'ordre : un jour sans ligne vaut zéro.
 */
export function summarize(rows: AudienceRow[], days: string[]): AudienceSummary {
  const wanted = new Set(days);
  const kept = rows.filter((row) => wanted.has(row.day));
  const totals: Totals = { ...ZERO };
  const perDay = new Map(days.map((day) => [day, { day, visits: 0, views: 0 }]));
  for (const row of kept) {
    add(totals, row);
    const point = perDay.get(row.day);
    if (point) {
      point.visits += row.visits;
      point.views += row.views;
    }
  }
  const byVisits = (b: Breakdown) => b.visits * 1000 + b.bookings + b.contacts;
  return {
    totals,
    days: [...perDay.values()],
    // Une provenance sans visite ni demande (pages vues seules) n'apprend rien.
    sources: groupBy(kept, (r) => r.source, sourceLabel, byVisits).filter(
      (s) => s.visits + s.bookings + s.contacts > 0,
    ),
    campaigns: groupBy(kept, (r) => r.campaign || null, (key) => key, byVisits),
    pages: groupBy(kept, (r) => r.path, pageLabel, (b) => b.views).filter((p) => p.views > 0),
    devices: groupBy(
      kept,
      (r) => r.device,
      (key) => (key === "mobile" ? "Téléphone et tablette" : "Ordinateur"),
      (b) => b.visits,
    ).filter((d) => d.visits > 0),
  };
}

/** Écart en pourcentage arrondi entre deux périodes, ou `null` sans base de comparaison. */
export function changePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Adresse de suivi d'une publicité : page d'arrivée et mots-clés `utm_*`. */
export function trackingUrl(siteUrl: string, input: { path: string; source: string; campaign: string }): string {
  const url = new URL(countedPath(input.path) ?? "/", siteUrl);
  const source = cleanTag(input.source);
  const campaign = cleanTag(input.campaign);
  if (source) url.searchParams.set("utm_source", source);
  if (source) url.searchParams.set("utm_medium", "pub");
  if (campaign) url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

/**
 * Haut de l'axe d'un graphique : le plus petit nombre rond et pair au moins
 * égal à `max`, pour que la graduation du milieu soit un entier.
 */
export function niceMax(max: number): number {
  if (max <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 4, 6, 8, 10]) {
    const candidate = step * magnitude;
    if (candidate >= max && candidate % 2 === 0) return candidate;
  }
  return 10 * magnitude;
}

/** Jours de `from` à `to` compris, dans l'ordre. `addDays` est injecté pour rester pur. */
export function dayRange(from: string, to: string, addDays: (day: string, n: number) => string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to && days.length < 400; day = addDays(day, 1)) days.push(day);
  return days;
}
