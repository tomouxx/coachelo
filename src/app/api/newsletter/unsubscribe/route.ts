// Désinscription par jeton : specs/07 §7.2. Un jeton mal formé ou inconnu
// reçoit la même réponse qu'un jeton valide. Aucune désinscription par adresse.
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { NotFound } from "@/lib/http/errors";
import { handle } from "@/lib/http/handler";
import { flag, getSettings } from "@/lib/settings/store";
import { blockBrevoContact } from "../brevo";

const TOKEN = /^[a-f0-9]{64}$/;

export const GET = handle(async (req) => {
  if (!flag(await getSettings(), "feature.newsletter")) throw new NotFound();
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (TOKEN.test(token)) {
    const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { token } });
    if (subscriber) {
      if (!subscriber.unsubscribed) {
        await prisma.newsletterSubscriber.update({ where: { token }, data: { unsubscribed: true } });
      }
      await blockBrevoContact(subscriber.email);
    }
  }
  return new Response(null, {
    status: 303,
    headers: { location: new URL("/?newsletter=desinscrite", getEnv().SITE_URL).toString() },
  });
});
