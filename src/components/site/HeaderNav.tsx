"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { isCurrent, type NavItem } from "./nav";

// Menu de l'en-tête : liens en ligne dès 1024 px, panneau en dessous
// (specs/06 §2.3, §9).

export function HeaderNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <nav aria-label="Navigation principale" className="hidden lg:block">
        <ul className="flex items-center gap-8">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isCurrent(item.href, pathname) ? "page" : undefined}
                className="type-label text-ink transition-colors hover:text-terracotta-deep aria-[current=page]:text-terracotta-deep"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-12 w-12 items-center justify-center rounded-full text-ink lg:hidden"
      >
        <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
        <span aria-hidden="true" className="relative block h-3.5 w-6">
          <span
            className={`absolute left-0 top-0 h-0.5 w-6 bg-ink transition-transform duration-200 ${open ? "translate-y-1.5 rotate-45" : ""}`}
          />
          <span
            className={`absolute bottom-0 left-0 h-0.5 w-6 bg-ink transition-transform duration-200 ${open ? "-translate-y-1.5 -rotate-45" : ""}`}
          />
        </span>
      </button>

      <nav
        id={panelId}
        aria-label="Navigation principale"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-ivory lg:hidden"
      >
        <ul className="container-site flex flex-col py-4">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={close}
                aria-current={isCurrent(item.href, pathname) ? "page" : undefined}
                className="type-h4 flex min-h-12 items-center text-ink aria-[current=page]:text-terracotta-deep"
              >
                {item.label}
              </Link>
            </li>
          ))}
          <li className="pt-4">
            <Link href="/reservation" onClick={close} className="btn-primary w-full">
              Réserver
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
