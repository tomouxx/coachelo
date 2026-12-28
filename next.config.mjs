/** Familles qui ont une page `/offres/<slug>` (specs/06 §1, règle 1). */
export const FAMILY_PAGES = ["sport", "nutrition", "hybride"];

/**
 * Redirige `www.<domaine>` vers l'adresse de `SITE_URL` (ou l'inverse si
 * `SITE_URL` porte le `www`). Sans cela, une visiteuse arrivée par l'autre
 * nom verrait ses formulaires refusés par le contrôle d'origine
 * (specs/07 §2.5). Aucune règle hors https, donc aucune en local.
 */
export function hostRedirects(siteUrl) {
  let site;
  try {
    site = new URL(siteUrl ?? "");
  } catch {
    return [];
  }
  if (site.protocol !== "https:") return [];
  const other = site.hostname.startsWith("www.") ? site.hostname.slice(4) : `www.${site.hostname}`;
  return [
    {
      source: "/:path*",
      // La valeur est lue comme une expression régulière : les points sont protégés.
      has: [{ type: "host", value: other.replaceAll(".", "\\.") }],
      destination: `${site.origin}/:path*`,
      permanent: true,
    },
  ];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` n'écrit pas de AGENTS.md à la racine (fichier non suivi).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      ...hostRedirects(process.env.SITE_URL),
      { source: "/services", destination: "/offres", permanent: true },
      { source: "/tarifs", destination: "/offres", permanent: true },
      { source: "/nutrition", destination: "/offres/nutrition", permanent: true },
      { source: "/temoignages", destination: "/#temoignages", permanent: true },
    ];
  },
  // Une famille hors de specs/06 §1 (règle 1) répond 404 dès le routage : la
  // réécriture vers une adresse sans route sert la page 404 rendue par le
  // serveur. Un notFound() levé par la page ne sert qu'une coquille vide avant
  // le JavaScript (Next.js 16.5, specs/journal.md).
  async rewrites() {
    return [
      {
        source: `/offres/:famille((?!(?:${FAMILY_PAGES.join("|")})$)[^/]+)`,
        destination: "/introuvable",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Un an, sans les sous-domaines : le navigateur ne repasse plus par http.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
