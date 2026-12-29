// Mesure d'audience côté navigateur (specs/07 §7.1). Rien n'est écrit sur
// l'appareil : ni cookie, ni stockage local. La provenance de la visite vit
// dans la mémoire de la page et disparaît avec elle.

type Kind = "view" | "booking" | "contact";

interface Arrival {
  referrer: string;
  utmSource: string;
  utmCampaign: string;
}

let arrival: Arrival | null = null;
let firstViewSent = false;

/** La visiteuse a demandé à ne pas être suivie (Do Not Track ou Global Privacy Control). */
function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === "1" || nav.globalPrivacyControl === true;
}

function referrerHostname(): string {
  try {
    return document.referrer ? new URL(document.referrer).hostname : "";
  } catch {
    return "";
  }
}

/** Rechargement ou retour arrière : la page se recharge au milieu d'une visite. */
function isReturn(): boolean {
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return navigation !== undefined && navigation.type !== "navigate";
}

function readArrival(): Arrival {
  if (arrival) return arrival;
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source") ?? "";
  // Après un rechargement, la provenance d'origine est perdue : le site se
  // donne lui-même comme référent, ce que le serveur lit « non attribuée ».
  const lost = isReturn() && !utmSource && !referrerHostname();
  arrival = {
    referrer: lost ? window.location.hostname : referrerHostname(),
    utmSource,
    utmCampaign: params.get("utm_campaign") ?? "",
  };
  return arrival;
}

/**
 * Première page d'une visite : arrivée depuis un autre site ou sans référent,
 * hors rechargement et retour arrière.
 */
function isEntry(from: Arrival): boolean {
  if (firstViewSent || isReturn()) return false;
  return from.referrer !== window.location.hostname;
}

function send(kind: Kind, path: string, entry: boolean): void {
  if (optedOut()) return;
  const body = JSON.stringify({ kind, path, entry, ...readArrival() });
  // keepalive : la requête part même si la page change aussitôt.
  void fetch("/api/audience", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

/** Compte une page vue. Appelé à l'arrivée puis à chaque changement de page. */
export function trackView(path: string): void {
  const entry = isEntry(readArrival());
  firstViewSent = true;
  send("view", path, entry);
}

/** Compte une réservation ou un message envoyé, rattaché à la provenance de la visite. */
export function trackGoal(kind: "booking" | "contact"): void {
  send(kind, window.location.pathname, false);
}
