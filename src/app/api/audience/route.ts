// Mesure d'audience : specs/07 §7.1. Un passage par page vue ou par demande
// envoyée, ajouté à des compteurs par jour. Rien n'identifie la visiteuse.
import { cleanTag, countedPath, deviceOf, isBot, sourceOf } from "@/lib/audience/model";
import { recordHit } from "@/lib/audience/store";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { handle, parseJson } from "@/lib/http/handler";
import { assertSameOrigin } from "@/lib/security/origin";
import { clientIp, key, rateLimit } from "@/lib/security/rate-limit";
import { todayInZurich } from "@/lib/time/zurich";
import { audienceInput } from "./schema";

const NOTHING = () => new Response(null, { status: 204 });

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  await rateLimit(key("audience", clientIp(req)), 300, 3600);
  const input = await parseJson(req, audienceInput);

  const userAgent = req.headers.get("user-agent");
  // Ni les robots, ni les personnes connectées au back-office ne sont comptés.
  if (isBot(userAgent) || req.cookies.has(SESSION_COOKIE)) return NOTHING();

  const path = countedPath(input.path);
  if (path === null) return NOTHING();

  const siteHost = new URL(getEnv().SITE_URL).hostname;
  await recordHit({
    day: todayInZurich(),
    path,
    source: sourceOf({ utmSource: input.utmSource, referrer: input.referrer, siteHost }),
    campaign: cleanTag(input.utmCampaign),
    device: deviceOf(userAgent),
    kind: input.kind,
    entry: input.entry,
  });
  return NOTHING();
});
