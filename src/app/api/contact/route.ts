// Formulaire de contact : specs/07 §3.2.
import { prisma } from "@/lib/db";
import { handle, json, parseJson } from "@/lib/http/handler";
import { sendMail } from "@/lib/mail";
import { adminRecipients, getMailBrand } from "@/lib/mail/brand";
import { contactNotifyAdmin } from "@/lib/mail/templates";
import { clientIp, key, rateLimit } from "@/lib/security/rate-limit";
import { contactInput } from "./schema";

export const POST = handle(async (req) => {
  await rateLimit(key("contact", clientIp(req)), 5, 3600);
  const input = await parseJson(req, contactInput);
  if (input.website) return json({ ok: true }, 201);

  const { firstName, lastName, email, phone, topic, message } = input;
  const fields = { firstName, lastName, email, phone, topic, message };

  await prisma.contactMessage.create({ data: fields });

  const admins = await adminRecipients();
  if (admins.length > 0) {
    const content = contactNotifyAdmin(fields, await getMailBrand());
    await sendMail({ to: admins, replyTo: fields.email, ...content });
  }
  return json({ ok: true }, 201);
});
