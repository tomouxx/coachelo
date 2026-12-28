// Client des routes du back-office (specs/05, contrat commun des écrans).

export const FAILURE_MESSAGE = "Une erreur est survenue. Rien n'a été enregistré.";

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type ErrorBody = { error?: unknown; code?: unknown; fields?: Record<string, string> };

function loginRedirect(): void {
  const here = `${window.location.pathname}${window.location.search}`;
  // Rechargement complet voulu : la session a disparu, tout l'état client est périmé.
  const target = new URL("/admin/login", window.location.origin);
  target.searchParams.set("retour", here);
  window.location.replace(target);
}

/**
 * Envoie du JSON (ou un `FormData` tel quel) et lit `{ error, code, fields? }`
 * en cas d'échec (specs/07 §5). Un 401 redirige vers la connexion.
 */
export async function apiFetch<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: "same-origin" };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { "content-type": "application/json" };
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiClientError(0, "Network", FAILURE_MESSAGE);
  }

  if (res.status === 401) {
    loginRedirect();
    throw new ApiClientError(401, "Unauthorized", "Session expirée. Reconnecte-toi.");
  }
  const data = (await res.json().catch(() => null)) as unknown;
  if (res.ok) return data as T;

  const err = (data ?? {}) as ErrorBody;
  if (res.status >= 500 || typeof err.error !== "string") {
    throw new ApiClientError(res.status, typeof err.code === "string" ? err.code : "Internal", FAILURE_MESSAGE);
  }
  throw new ApiClientError(res.status, String(err.code), err.error, err.fields);
}

/** Message à afficher pour une erreur quelconque. */
export function errorMessage(err: unknown): string {
  return err instanceof ApiClientError ? err.message : FAILURE_MESSAGE;
}
