import { z } from "zod";
import { InvalidSettingValue } from "@/lib/settings/errors";

// Schéma du texte riche (specs/05 §7.1). Les clés inconnues sont retirées
// par zod, un type de nœud ou de marque hors liste fait échouer l'analyse.

export const MAX_RICHTEXT_LENGTH = 60_000;

const href = z.string().max(500).regex(/^(https?:\/\/|mailto:)/i);

const mark = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({ type: z.literal("link"), attrs: z.object({ href }) }),
]);

const align = z.enum(["left", "center", "justify"]).nullish();

const text = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(5000),
  marks: z.array(mark).max(3).optional(),
});

const inline = z.union([text, z.object({ type: z.literal("hardBreak") })]);

const paragraph = z.object({
  type: z.literal("paragraph"),
  attrs: z.object({ textAlign: align }).optional(),
  content: z.array(inline).optional(),
});

const heading = z.object({
  type: z.literal("heading"),
  attrs: z.object({ level: z.literal(3), textAlign: align }),
  content: z.array(inline).optional(),
});

export type RichMark = z.infer<typeof mark>;
export type RichInline = z.infer<typeof inline>;
export type RichParagraph = z.infer<typeof paragraph>;
export type RichHeading = z.infer<typeof heading>;

export interface RichListItem {
  type: "listItem";
  content?: (RichParagraph | RichList)[];
}

export interface RichList {
  type: "bulletList" | "orderedList";
  content?: RichListItem[];
}

const listItem: z.ZodType<RichListItem> = z.lazy(() =>
  z.object({
    type: z.literal("listItem"),
    content: z.array(z.union([paragraph, bulletList, orderedList])).optional(),
  }),
);

const bulletList: z.ZodType<RichList> = z.lazy(() =>
  z.object({ type: z.literal("bulletList"), content: z.array(listItem).optional() }),
);

const orderedList: z.ZodType<RichList> = z.lazy(() =>
  z.object({ type: z.literal("orderedList"), content: z.array(listItem).optional() }),
);

export const richDocSchema = z.object({
  type: z.literal("doc"),
  content: z.array(z.union([paragraph, heading, bulletList, orderedList])).max(200),
});

export type RichDoc = z.infer<typeof richDocSchema>;
export type RichBlock = RichDoc["content"][number];

export const faqSchema = z
  .array(z.object({ q: z.string().trim().min(1).max(200), a: z.string().trim().min(1).max(1200) }))
  .max(20);

export type FaqItem = z.infer<typeof faqSchema>[number];

const DEFAULT_LABEL = "ce texte";

/** Analyse un document stocké. `""` donne `null`, tout écart lève `InvalidSettingValue`. */
export function parseRichText(raw: string, label = DEFAULT_LABEL): RichDoc | null {
  if (raw === "") return null;
  if (raw.length > MAX_RICHTEXT_LENGTH) throw new InvalidSettingValue(label);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new InvalidSettingValue(label);
  }
  const result = richDocSchema.safeParse(data);
  if (!result.success) throw new InvalidSettingValue(label);
  return result.data;
}

/** Analyse une FAQ stockée. `""` donne une liste vide. */
export function parseFaq(raw: string, label = DEFAULT_LABEL): FaqItem[] {
  if (raw === "") return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new InvalidSettingValue(label);
  }
  const result = faqSchema.safeParse(data);
  if (!result.success) throw new InvalidSettingValue(label);
  return result.data;
}

function inlineText(content: RichInline[] | undefined): string {
  return (content ?? []).map((n) => (n.type === "text" ? n.text : "\n")).join("");
}

function blockText(block: RichBlock | RichListItem): string {
  if (block.type === "paragraph" || block.type === "heading") return inlineText(block.content);
  return (block.content ?? []).map(blockText).join("\n");
}

/** Texte brut du document, blocs séparés par un saut de ligne. */
export function plainText(doc: RichDoc): string {
  return doc.content.map(blockText).join("\n").trim();
}

/** Valeur à stocker : le document nettoyé, ou `""` s'il ne contient aucun texte. */
export function normalizeRichText(raw: string, label = DEFAULT_LABEL): string {
  const doc = parseRichText(raw, label);
  if (!doc || plainText(doc) === "") return "";
  return JSON.stringify(doc);
}

/** Valeur à stocker pour une FAQ : la liste nettoyée, ou `""` si elle est vide. */
export function normalizeFaq(raw: string, label = DEFAULT_LABEL): string {
  const items = parseFaq(raw, label);
  return items.length === 0 ? "" : JSON.stringify(items);
}
