// Transport SMTP (specs/04 §6). Le transporteur nodemailer naît au premier envoi.
import nodemailer, { type Transporter } from "nodemailer";
import { getEnv } from "@/lib/env";
import type { MailMessage, MailTransport } from "./index";

export class MailNotConfigured extends Error {
  constructor() {
    super("SMTP non configuré : SMTP_HOST manquant");
    this.name = "MailNotConfigured";
  }
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const env = getEnv();
  if (!env.SMTP_HOST) throw new MailNotConfigured();
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" } : undefined,
  });
  return transporter;
}

export const smtpTransport: MailTransport = {
  name: "smtp",
  async send(message: MailMessage): Promise<void> {
    const t = getTransporter();
    await t.sendMail({
      from: getEnv().SMTP_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: message.replyTo,
    });
  },
};
