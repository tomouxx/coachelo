// Transport de développement et de test : un fichier JSON par message (specs/04 §6).
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/lib/env";
import type { MailMessage, MailTransport } from "./index";

/** `2027-01-12T07:00:00.123Z` devient `20270112T070000123Z`. */
function compactIso(date: Date): string {
  return date.toISOString().replace(/[-:.]/g, "");
}

export const fakeTransport: MailTransport = {
  name: "fake",
  async send(message: MailMessage): Promise<void> {
    const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), getEnv().OUTBOX_DIR);
    await mkdir(dir, { recursive: true });
    const sentAt = new Date();
    const name = `${compactIso(sentAt)}-${randomBytes(4).toString("hex")}.json`;
    const { to, subject, html, text, replyTo } = message;
    const content = { to, subject, html, text, replyTo, sentAt: sentAt.toISOString() };
    await writeFile(path.join(dir, name), JSON.stringify(content, null, 2), "utf8");
  },
};
