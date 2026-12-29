"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackView } from "@/lib/audience/client";

/** Compte une page vue à l'arrivée et à chaque changement de page (specs/07 §7.1). */
export function AudienceTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    trackView(pathname);
  }, [pathname]);

  return null;
}
