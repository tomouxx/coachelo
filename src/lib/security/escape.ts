// Échappement des valeurs placées dans un e-mail HTML : specs/07 §4.4.

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

/** À appeler sur une valeur déjà échappée. */
export function nl2br(escaped: string): string {
  return escaped.replace(/\r?\n/g, "<br>");
}
