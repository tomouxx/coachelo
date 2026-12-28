// Inscription à la newsletter : specs/07 §7.2. La réponse est la même que
// l'adresse soit nouvelle, désinscrite ou déjà inscrite.
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { clientIp, key, rateLimit } from "@/lib/security/rate-limit";
import { flag, getSettings } from "@/lib/settings/store";
import { syncBrevoContact } from "./brevo";

const newsletterInput = z.object({
  email: z.string().trim().toLowerCase().email().max(190),
  website: z.string().max(200).default(""),
});

async function subscribe(email: string): Promise<void> {
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (existing) {
    if (existing.unsubscribed) {
      await prisma.newsletterSubscriber.update({ where: { email }, data: { unsubscribed: false } });
    }
    return;
  }
  try {
    await prisma.newsletterSubscriber.create({ data: { email, token: randomBytes(32).toString("hex") } });
  } catch (err) {
    // Inscription simultanée de la même adresse : la première ligne suffit.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
  }
}

export const POST = handle(async (req) => {
  if (!flag(await getSettings(), "feature.newsletter")) throw new NotFound();
  await rateLimit(key("newsletter", clientIp(req)), 5, 3600);
  const { email, website } = await parseJson(req, newsletterInput);
  if (website) return json({ ok: true }, 201);

  await subscribe(email);
  await syncBrevoContact(email);
  return json({ ok: true }, 201);
});
