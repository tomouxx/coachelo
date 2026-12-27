import { toMediaView, type MediaView } from "@/app/api/admin/media/view";
import { prisma } from "@/lib/db";
import { REGISTRY, type SettingDef, type SettingGroup } from "@/lib/settings/registry";

// Données des écrans de réglages, chargées côté serveur (specs/05 §6).

export async function loadMediaLibrary(): Promise<MediaView[]> {
  const rows = await prisma.mediaFile.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  return rows.map(toMediaView);
}

/** Réglages des groupes donnés, dans l'ordre des groupes puis du registre. */
export function defsOf(groups: readonly SettingGroup[]): SettingDef[] {
  return groups.flatMap((g) => REGISTRY.filter((d) => d.group === g).map((d) => ({ ...d })));
}

/** Groupes de l'écran Contenu du site : tous sauf Identité, Tarifs et Rubriques. */
export const CONTENT_GROUPS: SettingGroup[] = [
  "Accueil", "Offres", "À propos", "Contact", "Réservation", "Pages légales", "Référencement",
];
