import type { MessageView } from "@/app/api/admin/messages/view";

// Liste de l'écran Messages : non traités d'abord, puis par date décroissante
// (specs/05 §5.3, US-38).

export function sortMessages(list: MessageView[]): MessageView[] {
  return [...list].sort(
    (a, b) => Number(a.handled) - Number(b.handled) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
}

/**
 * Liste après l'enregistrement d'un message. Sous le filtre « à traiter »
 * (`onlyOpen`), un message devenu traité quitte la liste.
 */
export function withSavedMessage(list: MessageView[], saved: MessageView, onlyOpen: boolean): MessageView[] {
  if (onlyOpen && saved.handled) return list.filter((x) => x.id !== saved.id);
  return sortMessages(list.map((x) => (x.id === saved.id ? saved : x)));
}
