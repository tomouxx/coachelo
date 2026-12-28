// Appels du navigateur aux routes de l'API : lecture typée du corps d'erreur
// `{ error, code, fields }` (specs/07 §5). Partagé par le parcours de
// réservation et le formulaire de contact.

/** Erreur d'API lue dans le corps de la réponse. */
export interface ApiFailure {
  status: number; // 0 pour une panne réseau
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

export async function readFailure(res: Response): Promise<ApiFailure> {
  try {
    const body = (await res.json()) as { error?: unknown; code?: unknown; fields?: unknown };
    return {
      status: res.status,
      code: typeof body.code === "string" ? body.code : "",
      message: typeof body.error === "string" ? body.error : "",
      fields: body.fields && typeof body.fields === "object" ? (body.fields as Record<string, string>) : undefined,
    };
  } catch {
    return { status: res.status, code: "", message: "" };
  }
}

export async function call<T>(url: string, init?: RequestInit): Promise<Result<T>> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    return { ok: false, error: { status: 0, code: "", message: "" } };
  }
  if (!res.ok) return { ok: false, error: await readFailure(res) };
  try {
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, error: { status: res.status, code: "", message: "" } };
  }
}

/** POST d'un corps JSON. */
export function postJson<T>(url: string, body: unknown): Promise<Result<T>> {
  return call<T>(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
