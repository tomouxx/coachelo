"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, LogOut, Menu, X } from "lucide-react";

type Entry = { label: string; href: string };

const ENTRIES: Entry[] = [
  { label: "Tableau de bord", href: "/admin" },
  { label: "Réservations", href: "/admin/reservations" },
  { label: "Disponibilités", href: "/admin/disponibilites" },
  { label: "Offres", href: "/admin/offres" },
  { label: "Tarifs", href: "/admin/tarifs" },
  { label: "Témoignages", href: "/admin/temoignages" },
  { label: "Messages", href: "/admin/messages" },
  { label: "Audience", href: "/admin/audience" },
  { label: "Contenu du site", href: "/admin/contenu" },
  { label: "Identité", href: "/admin/identite" },
  { label: "Paramètres", href: "/admin/parametres" },
];

const BLOG_ENTRY: Entry = { label: "Blog", href: "/admin/blog" };

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar({
  userName,
  unreadMessages,
  blogEnabled,
}: {
  userName: string;
  unreadMessages: number;
  /** Entrée Blog affichée quand `feature.blog` vaut `true` (specs/05 §1.1). */
  blogEnabled: boolean;
}) {
  const entries = blogEnabled ? [...ENTRIES, BLOG_ENTRY] : ENTRIES;
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <aside className="border-b border-line bg-nude lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between px-4 py-4 lg:px-6 lg:py-6">
        <Link href="/admin" className="font-display text-xl text-ink">
          Back-office
        </Link>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-field text-ink lg:hidden"
          aria-expanded={open}
          aria-controls="admin-menu"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>
      </div>

      <div
        id="admin-menu"
        className={`${open ? "flex" : "hidden"} flex-1 flex-col px-3 pb-4 lg:flex lg:px-4`}
      >
        <nav aria-label="Back-office" className="flex-1">
          <ul className="space-y-1">
            {entries.map((entry) => {
              const active = isActive(pathname, entry.href);
              const badge = entry.href === "/admin/messages" && unreadMessages > 0;
              return (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-11 items-center justify-between rounded-field px-3 text-[15px] transition-colors ${
                      active ? "bg-ink text-ivory" : "text-ink hover:bg-ivory"
                    }`}
                  >
                    <span>{entry.label}</span>
                    {badge && (
                      <span
                        className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-terracotta-deep px-2 text-xs font-semibold text-ivory"
                        aria-label={`${unreadMessages} non traité${unreadMessages > 1 ? "s" : ""}`}
                      >
                        {unreadMessages}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-6 space-y-2 border-t border-line pt-4">
          <p className="px-3 text-sm text-taupe">
            Connectée : <span className="font-medium text-ink">{userName}</span>
          </p>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-field px-3 text-[15px] text-ink hover:bg-ivory"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Voir le site
          </a>
          <button
            type="button"
            onClick={logout}
            disabled={leaving}
            className="flex min-h-11 w-full items-center gap-2 rounded-field px-3 text-left text-[15px] text-ink hover:bg-ivory disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Déconnexion
          </button>
        </div>
      </div>
    </aside>
  );
}
