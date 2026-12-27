import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

function outboxDir(): string {
  return process.env.OUTBOX_DIR ?? "./storage/outbox";
}

/** Messages écrits par l'adaptateur fake, triés par nom de fichier. */
export function readOutbox<T = Record<string, unknown>>(): T[] {
  const dir = outboxDir();
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")) as T);
}

export function clearOutbox(): void {
  rmSync(outboxDir(), { recursive: true, force: true });
}
