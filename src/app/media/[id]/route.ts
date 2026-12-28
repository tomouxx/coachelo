import { handle } from "@/lib/http/handler";
import { readMedia } from "@/lib/media/store";

// Service public d'un média (specs/05 §8.4). Un fichier n'est jamais
// remplacé, d'où le cache immuable. handle() journalise et rend en 500
// une erreur inattendue (base indisponible), specs/07 §5.2.

export const dynamic = "force-dynamic";

export const GET = handle(async (_req, ctx) => {
  const { id } = await ctx.params;
  const media = await readMedia(id);
  if (!media) return new Response("Introuvable.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(media.bytes, {
    status: 200,
    headers: {
      "Content-Type": media.mime,
      "Content-Length": String(media.bytes.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
});
