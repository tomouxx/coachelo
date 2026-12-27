// Liste et téléversement des médias : specs/05 §8.3 et §8.5.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { MediaTooLarge, ValidationFailed } from "@/lib/http/errors";
import { handle, json } from "@/lib/http/handler";
import { MAX_UPLOAD_BYTES, saveUpload } from "@/lib/media/store";
import { MAX_ALT_LENGTH, toMediaView } from "./view";

const MAX_REQUEST_BYTES = 4_500_000;

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  const rows = await prisma.mediaFile.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  return json(rows.map(toMediaView));
});

export const POST = handle(async (req) => {
  const session = await requireAdminApi(req);
  if (Number(req.headers.get("content-length") ?? "0") > MAX_REQUEST_BYTES) throw new MediaTooLarge();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ValidationFailed(undefined, "Format de requête inattendu.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ValidationFailed({ file: "Choisis une image." });
  if (file.size > MAX_UPLOAD_BYTES) throw new MediaTooLarge();

  const alt = form.get("alt") ?? "";
  if (typeof alt !== "string" || alt.trim().length > MAX_ALT_LENGTH) {
    throw new ValidationFailed({ alt: `${MAX_ALT_LENGTH} caractères au plus.` });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await saveUpload({ bytes, alt, by: session.email });
  return json(saved, 201);
});
