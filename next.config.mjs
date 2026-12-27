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
