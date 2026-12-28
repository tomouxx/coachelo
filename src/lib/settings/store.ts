import type { Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { normalizeFaq, normalizeRichText } from "@/lib/richtext/schema";
import { isDay } from "@/lib/time/zurich";
import { InvalidSettingValue, UnknownSetting } from "@/lib/http/errors";
import { findSetting, REGISTRY, type SettingDef, type Settings } from "./registry";

// Lecture et écriture des réglages (specs/02 §4.1).

type Db = Prisma.TransactionClient;

/**
 * Défauts du registre, remplacés par les lignes de `Setting`, même vides.
 * Lecture dédupliquée par requête (specs/00 §4.7), sans effet hors rendu React.
 */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await prisma.setting.findMany({ select: { key: true, value: true } });
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const settings: Settings = {};
  for (const d of REGISTRY) settings[d.key] = stored.get(d.key) ?? d.default;
  return settings;
});

/** Valeur nettoyée à stocker, ou `InvalidSettingValue`. */
async function validate(d: SettingDef, value: unknown, db: Db): Promise<string> {
  if (typeof value !== "string") throw new InvalidSettingValue(d.label);
  if (d.maxLength !== undefined && value.length > d.maxLength) throw new InvalidSettingValue(d.label);
  switch (d.type) {
    case "boolean":
      if (value !== "true" && value !== "false") throw new InvalidSettingValue(d.label);
      return value;
    case "date":
      if (!isDay(value)) throw new InvalidSettingValue(d.label);
      return value;
    case "image":
      if (value === "") return value;
      if (!(await db.mediaFile.findUnique({ where: { id: value }, select: { id: true } }))) {
        throw new InvalidSettingValue(d.label);
      }
      return value;
    case "richtext":
      return normalizeRichText(value, d.label);
    case "faq":
      return normalizeFaq(value, d.label);
    default:
      return value;
  }
}

async function write(values: Record<string, string>, by: string, db: Db): Promise<void> {
  const defs = Object.keys(values).map((key) => {
    const d = findSetting(key);
    if (!d) throw new UnknownSetting(key);
    return d;
  });
  const cleaned: [string, string][] = [];
  for (const d of defs) cleaned.push([d.key, await validate(d, values[d.key], db)]);
  for (const [key, value] of cleaned) {
    await db.setting.upsert({
      where: { key },
      create: { key, value, updatedBy: by },
      update: { value, updatedBy: by },
    });
  }
}

/**
 * Valide puis écrit toutes les valeurs, tout ou rien. Avec `tx`, écrit dans
 * cette transaction (date et prix enregistrés ensemble, specs/05 §4).
 */
export async function setSettings(
  values: Record<string, string>,
  by: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (tx) return write(values, by, tx);
  await prisma.$transaction((db) => write(values, by, db));
}

/** `"true"` donne `true`, toute autre valeur `false`. */
export function flag(s: Settings, key: string): boolean {
  return s[key] === "true";
}

/** Lignes non vides d'un réglage de type `list`. */
export function lines(s: Settings, key: string): string[] {
  return (s[key] ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
