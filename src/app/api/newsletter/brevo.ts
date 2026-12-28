// Synchronisation facultative avec Brevo (specs/07 §7.2). Sans BREVO_API_KEY,
// rien n'est envoyé. Un échec est journalisé sans l'adresse et ne lève pas.
import { getEnv } from "@/lib/env";

const API = "https://api.brevo.com/v3/contacts";
const TIMEOUT_MS = 5000;

async function call(action: string, url: string, method: string, body: unknown): Promise<void> {
  const apiKey = getEnv().BREVO_API_KEY;
  if (!apiKey) return;
  try {
    const res = await fetch(url, {
      method,
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error("[newsletter]", "brevo", action, res.status);
  } catch (err) {
    console.error("[newsletter]", "brevo", action, err instanceof Error ? err.name : typeof err);
  }
}

export async function syncBrevoContact(email: string): Promise<void> {
  const listId = Number(getEnv().BREVO_LIST_ID);
  await call("sync", API, "POST", {
    email,
    updateEnabled: true,
    emailBlacklisted: false,
    ...(Number.isInteger(listId) && listId > 0 ? { listIds: [listId] } : {}),
  });
}

export async function blockBrevoContact(email: string): Promise<void> {
  await call("block", `${API}/${encodeURIComponent(email)}`, "PUT", { emailBlacklisted: true });
}
