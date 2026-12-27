import { PublicShell } from "@/components/site/PublicShell";

// Gabarit commun des pages publiques (specs/06 §2.2).

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
