import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { toBookingView } from "@/app/api/admin/bookings/view";
import StatusBadge from "@/components/admin/activity/StatusBadge";
import { formatInstant } from "@/components/admin/activity/format";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

// Tableau de bord (specs/05 §1.3) : trois compteurs, des raccourcis et les huit
// dernières réservations. Aucun compteur d'articles (US-23, US-38).

export const metadata: Metadata = { title: "Tableau de bord" };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const SHORTCUTS = [
  { label: "Modifier mes tarifs", href: "/admin/tarifs" },
  { label: "Modifier mes textes", href: "/admin/contenu" },
  { label: "Changer mon logo", href: "/admin/identite" },
];

export default async function DashboardPage() {
  const session = await requireAdminPage();
  const now = new Date();
  const [pending, upcoming, unread, latest] = await Promise.all([
    prisma.booking.count({ where: { status: "PENDING" } }),
    prisma.booking.count({
      where: {
        kind: "SLOT",
        status: { in: ["PENDING", "CONFIRMED"] },
        startsAt: { gte: now, lte: new Date(now.getTime() + WEEK_MS) },
      },
    }),
    prisma.contactMessage.count({ where: { handled: false } }),
    prisma.booking.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8 }),
  ]);

  const counters = [
    { label: "Réservations en attente", value: pending, href: "/admin/reservations?statut=PENDING" },
    { label: "Rendez-vous des 7 prochains jours", value: upcoming, href: "/admin/reservations?periode=7j" },
    { label: "Messages à traiter", value: unread, href: "/admin/messages" },
  ];

  return (
    <div className="max-w-5xl">
      <header className="mb-8">
        <h1 className="type-h2 text-ink">Bonjour {session.name}</h1>
        <p className="mt-2 text-taupe">Voici ce qui t&apos;attend aujourd&apos;hui.</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-3">
        {counters.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="block h-full rounded-card bg-ivory p-6 shadow-card transition-colors hover:bg-nude/60">
              <span className="block font-display text-4xl text-ink">{c.value}</span>
              <span className="mt-2 block text-sm text-taupe">{c.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <nav aria-label="Raccourcis" className="mt-8 flex flex-wrap gap-3">
        {SHORTCUTS.map((s) => (
          <Link key={s.href} href={s.href} className="btn-secondary-light">
            {s.label}
          </Link>
        ))}
        <a href="/" target="_blank" rel="noopener" className="btn-secondary-light inline-flex items-center gap-2">
          Voir le site <ArrowUpRight className="h-4 w-4" aria-hidden />
        </a>
      </nav>

      <section aria-labelledby="latest-bookings" className="mt-10">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="latest-bookings" className="type-h3 text-ink">
            Dernières réservations
          </h2>
          <Link href="/admin/reservations" className="text-sm font-medium text-terracotta-deep hover:underline">
            Toutes les réservations
          </Link>
        </div>
        {latest.length === 0 ? (
          <p className="rounded-card bg-ivory p-8 text-center text-taupe shadow-card">Aucune réservation pour le moment.</p>
        ) : (
          <div className="overflow-x-auto rounded-card bg-ivory shadow-card">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-line text-taupe">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Reçue le</th>
                  <th scope="col" className="px-4 py-3 font-medium">Cliente</th>
                  <th scope="col" className="px-4 py-3 font-medium">Offre et formule</th>
                  <th scope="col" className="px-4 py-3 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {latest.map((row) => toBookingView(row)).map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap px-4 py-3">{formatInstant(b.createdAt)}</td>
                    <td className="px-4 py-3">
                      {b.firstName} {b.lastName}
                    </td>
                    <td className="px-4 py-3">
                      {b.offerName} · {b.formulaLabel}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
