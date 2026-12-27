// Destination après connexion : specs/05 §2, règle 1.

export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/admin")) return "/admin";
  if (value.includes("//") || value.includes("\\")) return "/admin";
  return value;
}
