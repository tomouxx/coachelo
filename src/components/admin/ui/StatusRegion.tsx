// Retour d'état d'une action d'écriture (specs/05 §1.2).

export type Status = { tone: "success" | "error"; text: string } | null;

export const SAVED: Status = { tone: "success", text: "Enregistré" };

export default function StatusRegion({ status, className = "" }: { status: Status; className?: string }) {
  const color = status?.tone === "error" ? "text-terracotta-deep" : "text-ink";
  return (
    <p role="status" aria-live="polite" className={`min-h-6 text-sm ${color} ${className}`}>
      {status?.text ?? ""}
    </p>
  );
}
