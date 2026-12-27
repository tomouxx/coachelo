import { flag, getSettings } from "@/lib/settings/store";

/** Interrupteur du blog masqué (specs/07 §6), lu dans le réglage `feature.blog`. */
export async function isBlogEnabled(): Promise<boolean> {
  return flag(await getSettings(), "feature.blog");
}
