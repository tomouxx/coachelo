// Envoi des e-mails : specs/04 §6.
import { getEnv } from "@/lib/env";
import { fakeTransport } from "./fake";
import { smtpTransport } from "./smtp";

export interface MailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface MailTransport {
  name: "smtp" | "fake";
  send(message: MailMessage): Promise<void>;
}

let override: MailTransport | null = null;

/** Transport choisi par `MAIL_TRANSPORT` (specs/01 §3.4), sauf transport de test posé. */
export function getTransport(): MailTransport {
  if (override) return override;
  return getEnv().MAIL_TRANSPORT === "smtp" ? smtpTransport : fakeTransport;
}

export function setTransportForTests(t: MailTransport | null): void {
  override = t;
}

/** Ne lève jamais : un échec est journalisé, sans donnée personnelle, et renvoie `false`. */
export async function sendMail(message: MailMessage): Promise<boolean> {
  try {
    await getTransport().send(message);
    return true;
  } catch (err) {
    console.error("[mail]", "échec d'envoi", err instanceof Error ? err.name : typeof err);
    return false;
  }
}
