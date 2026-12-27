import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";

// Robots : tout est indexable sauf le back-office et l'API (specs/06 §1, règle 5).

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = getEnv().SITE_URL.replace(/\/+$/, "");
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
