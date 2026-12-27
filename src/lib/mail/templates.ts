// Modèles des e-mails (specs/04 §6, specs/07 §4.4). Chaque valeur placée dans
// `html` passe par escapeHtml. `text` est construit à part, sans balise.
import { formatPrice } from "@/lib/catalog/pricing";
import type { BookingKind } from "@/lib/catalog/types";
import { escapeHtml, nl2br } from "@/lib/security/escape";
import { formatDay, formatMinutes } from "@/lib/time/zurich";

export interface MailBrand {
  name: string;
  title: string;
  address: string;
  siteUrl: string;
}

export interface MailContent {
  subject: string;
  html: string;
  text: string;
}

export interface BookingMail {
  kind: BookingKind;
  offerName: string;
  formulaLabel: string;
  day: string | null;
  startMin: number | null;
  durationMin: number | null;
  priceCents: number | null;
  /** Texte de prix affiché quand `priceCents` est nul (« Sur demande », « Offerte »). */
  priceText?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  goal: string | null;
  message: string | null;
}

export interface ContactMail {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
}

export const SUBJECT_MAX = 150;

/** Objet sur une seule ligne, 150 caractères au plus. */
export function subjectLine(value: string): string {
  return value.replace(/\r?\n|\r/g, " ").slice(0, SUBJECT_MAX);
}

type Row = [label: string, value: string];

/** Valeur libre en HTML : échappée, puis sauts de ligne en <br>. */
function htmlValue(value: string): string {
  return nl2br(escapeHtml(value));
}

function htmlRows(rows: Row[]): string {
  const cells = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#6b5e57;vertical-align:top">${escapeHtml(label)}</td>` +
        `<td style="padding:4px 0">${htmlValue(value)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" style="border-collapse:collapse">${cells}</table>`;
}

function textRows(rows: Row[]): string {
  return rows.map(([label, value]) => `${label} : ${value}`).join("\n");
}

function htmlLayout(brand: MailBrand, body: string): string {
  const name = escapeHtml(brand.name);
  const title = escapeHtml(brand.title);
  const footer = [brand.name, brand.title, brand.address, brand.siteUrl]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" · ");
  return (
    `<div style="font-family:Arial,sans-serif;color:#2b2522;max-width:560px">` +
    `<p style="margin:0 0 16px"><strong>${name}</strong><br>${title}</p>` +
    body +
    `<p style="margin:24px 0 0;font-size:12px;color:#6b5e57">${footer}</p>` +
    `</div>`
  );
}

function textLayout(brand: MailBrand, body: string): string {
  const footer = [brand.name, brand.title, brand.address, brand.siteUrl].filter(Boolean).join(" · ");
  return `${brand.name}\n${brand.title}\n\n${body}\n\n--\n${footer}\n`;
}

function paragraphHtml(text: string): string {
  return `<p style="margin:0 0 12px">${htmlValue(text)}</p>`;
}

function priceLabel(b: BookingMail): string {
  if (b.priceCents !== null) return formatPrice(b.priceCents);
  return b.priceText?.trim() || "Sur demande";
}

/** Lignes communes : offre, formule, date et heure à Zurich, prix. */
function bookingRows(b: BookingMail): Row[] {
  const rows: Row[] = [
    ["Offre", b.offerName],
    ["Formule", b.formulaLabel],
  ];
  if (b.kind === "SLOT" && b.day !== null && b.startMin !== null) {
    rows.push(["Date", formatDay(b.day, "long")], ["Heure", formatMinutes(b.startMin)]);
    if (b.durationMin !== null) rows.push(["Durée", `${b.durationMin} min`]);
  }
  rows.push(["Prix", priceLabel(b)]);
  return rows;
}

function personRows(b: BookingMail | ContactMail): Row[] {
  const rows: Row[] = [
    ["Prénom", b.firstName],
    ["Nom", b.lastName],
    ["E-mail", b.email],
    ["Téléphone", b.phone],
  ];
  return rows.filter(([, value]) => value !== "");
}

function freeTextRows(b: BookingMail): Row[] {
  const rows: Row[] = [];
  if (b.goal) rows.push(["Objectif", b.goal]);
  if (b.message) rows.push(["Message", b.message]);
  return rows;
}

function compose(brand: MailBrand, subject: string, intro: string[], rows: Row[], outro: string[]): MailContent {
  const html = htmlLayout(
    brand,
    intro.map(paragraphHtml).join("") + htmlRows(rows) + outro.map(paragraphHtml).join(""),
  );
  const textBody = [...intro, "", textRows(rows), ...(outro.length ? ["", ...outro] : [])].join("\n");
  return { subject: subjectLine(subject), html, text: textLayout(brand, textBody) };
}

/** À la cliente, après un `POST /api/bookings` réussi. */
export function bookingReceived(b: BookingMail, brand: MailBrand): MailContent {
  const slot = b.kind === "SLOT";
  const subject = slot ? "Ta demande de rendez-vous est bien reçue" : "Ta demande est bien reçue";
  const intro = [
    `Bonjour ${b.firstName},`,
    slot
      ? `Merci pour ta demande. ${brand.name} confirme ton rendez-vous par e-mail.`
      : `Merci pour ta demande. ${brand.name} te répond par e-mail pour convenir de la suite.`,
  ];
  return compose(brand, subject, intro, [...bookingRows(b), ...personRows(b), ...freeTextRows(b)], []);
}

/** Aux administratrices, avec `replyTo` = e-mail de la cliente. */
export function bookingNotifyAdmin(b: BookingMail, brand: MailBrand): MailContent {
  const subject = `Nouvelle demande : ${b.firstName} ${b.lastName}`;
  const kind = b.kind === "SLOT" ? "Nouvelle demande de rendez-vous." : "Nouvelle demande sans date.";
  const rows = [...bookingRows(b), ...personRows(b), ...freeTextRows(b)];
  return compose(brand, subject, [kind], rows, [`Gérer les réservations : ${brand.siteUrl}/admin/reservations`]);
}

/** À la cliente, quand une réservation passe à CONFIRMED. */
export function bookingConfirmed(b: BookingMail, brand: MailBrand): MailContent {
  const slot = b.kind === "SLOT";
  const subject = slot ? "Ton rendez-vous est confirmé" : "Ta demande est confirmée";
  const intro = [
    `Bonjour ${b.firstName},`,
    slot ? "Ton rendez-vous est confirmé. À bientôt !" : `Ta demande est confirmée. ${brand.name} revient vers toi pour la suite.`,
  ];
  return compose(brand, subject, intro, [...bookingRows(b), ...personRows(b), ...freeTextRows(b)], []);
}

/** Aux administratrices, après un `POST /api/contact` réussi. */
export function contactNotifyAdmin(c: ContactMail, brand: MailBrand): MailContent {
  const rows: Row[] = [...personRows(c)];
  if (c.topic) rows.push(["Sujet", c.topic]);
  rows.push(["Message", c.message]);
  return compose(brand, `Nouveau message : ${c.firstName}`, ["Nouveau message reçu par le formulaire de contact."], rows, [
    `Lire les messages : ${brand.siteUrl}/admin/messages`,
  ]);
}
