/** Familles qui ont une page `/offres/<slug>` (specs/06 §1, règle 1). */
export const FAMILY_PAGES = ["sport", "nutrition", "hybride"];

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
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
