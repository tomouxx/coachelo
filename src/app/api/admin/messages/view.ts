import type { ContactMessage } from "@prisma/client";
import { z } from "zod";
import { messagesWhere, type MessageFilters } from "@/lib/admin/activity";
import { prisma } from "@/lib/db";

// Messages du formulaire de contact (specs/05 §5.3).

export const messagePatch = z.strictObject({ handled: z.boolean() });

export interface MessageView {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  handled: boolean;
  createdAt: string;
}

export function toMessageView(m: ContactMessage): MessageView {
  return {
    id: m.id,
    firstName: m.firstName,
    lastName: m.lastName,
    email: m.email,
    phone: m.phone,
    topic: m.topic,
    message: m.message,
    handled: m.handled,
    createdAt: m.createdAt.toISOString(),
  };
}

export const MAX_MESSAGES = 200;

/** Non traités d'abord, puis du plus récent au plus ancien (`US-38`), 200 au plus comme les réservations. */
export async function listMessages(f: MessageFilters = {}): Promise<MessageView[]> {
  const rows = await prisma.contactMessage.findMany({
    where: messagesWhere(f),
    orderBy: [{ handled: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    take: MAX_MESSAGES,
  });
  return rows.map(toMessageView);
}
