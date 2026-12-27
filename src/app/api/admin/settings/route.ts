// Réglages du back-office : specs/05 §6, specs/02 §4.
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/session";
import { handle, json, parseJson } from "@/lib/http/handler";
import { REGISTRY } from "@/lib/settings/registry";
import { getSettings, setSettings } from "@/lib/settings/store";

const settingsInput = z.strictObject({
  values: z.record(z.string(), z.string()),
});

async function snapshot(): Promise<Response> {
  return json({ defs: REGISTRY, values: await getSettings() });
}

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  return snapshot();
});

export const PUT = handle(async (req) => {
  const session = await requireAdminApi(req);
  const { values } = await parseJson(req, settingsInput);
  await setSettings(values, session.email);
  return snapshot();
});
