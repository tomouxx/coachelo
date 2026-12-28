import { getSettings } from "@/lib/settings/store";

// Icône que les navigateurs demandent d'office à /favicon.ico : le logo
// téléversé dans Identité quand il existe, sinon l'icône du dépôt. La
// redirection est relative, pour rester juste derrière le mandataire.

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const logo = ((await getSettings())["brand.logo"] ?? "").trim();
  return new Response(null, {
    status: 307,
    headers: { Location: logo ? `/media/${logo}` : "/favicon-default.ico", "Cache-Control": "public, max-age=600" },
  });
}
