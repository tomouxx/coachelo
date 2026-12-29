import type { Metadata } from "next";
import Link from "next/link";
import DailyChart from "@/components/admin/audience/DailyChart";
import TrackingLink from "@/components/admin/audience/TrackingLink";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import { changePercent, dayRange, summarize, type Breakdown } from "@/lib/audience/model";
import { firstMeasuredDay, loadAudience } from "@/lib/audience/store";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { addDays, formatDay, todayInZurich, zurichToUtc } from "@/lib/time/zurich";

// Écran Audience (specs/05 §5.5) : visites, provenance, pages vues et demandes
// reçues sur une période, d'après les compteurs de specs/07 §7.1.

export const metadata: Metadata = { title: "Audience" };

const PERIODS = [7, 30, 90] as const;
type Period = (typeof PERIODS)[number];

function periodOf(value: string | string[] | undefined): Period {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return PERIODS.find((p) => p === n) ?? 30;
}

const number = new Intl.NumberFormat("fr-CH");
const shortDay = new Intl.DateTimeFormat("fr-CH", { timeZone: "UTC", day: "numeric", month: "short" });
const tick = (day: string) => shortDay.format(new Date(`${day}T12:00:00Z`));

function received(from: string, to: string) {
  const createdAt = { gte: zurichToUtc(from, 0), lt: zurichToUtc(addDays(to, 1), 0) };
  return Promise.all([
    prisma.booking.count({ where: { createdAt } }),
    prisma.contactMessage.count({ where: { createdAt } }),
  ]);
}

function Delta({ current, previous, period }: { current: number; previous: number | null; period: Period }) {
  const change = previous === null ? null : changePercent(current, previous);
  if (change === null) return <span className="mt-1 block text-xs text-taupe">Pas encore de comparaison</span>;
  const sign = change > 0 ? "+" : "";
  return (
    <span className="mt-1 block text-xs text-taupe">
      <span className="font-medium text-ink">{sign}{change} %</span> par rapport aux {period} jours précédents
    </span>
  );
}

function Share({ value, total }: { value: number; total: number }) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <span className="flex items-center justify-end gap-3">
      <span aria-hidden className="hidden h-1 w-20 overflow-hidden rounded-full bg-line sm:block">
        <span className="block h-full rounded-full bg-terracotta" style={{ width: `${percent}%` }} />
      </span>
      <span className="w-10 tabular-nums">{percent} %</span>
    </span>
  );
}

function BreakdownTable({
  caption,
  first,
  rows,
  columns,
  minWidth = "",
}: {
  /** Largeur minimale du tableau : en dessous, il défile dans sa carte. */
  minWidth?: string;
  caption: string;
  first: string;
  rows: Breakdown[];
  columns: { label: string; cell: (row: Breakdown) => React.ReactNode }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-sm ${minWidth}`}>
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line text-taupe">
          <tr>
            <th scope="col" className="py-3 pr-4 font-medium">{first}</th>
            {columns.map((c) => (
              <th key={c.label} scope="col" className="px-4 py-3 text-right font-medium last:pr-0">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-line last:border-b-0">
              <th scope="row" className="max-w-[16rem] truncate py-3 pr-4 font-normal text-ink">{row.label}</th>
              {columns.map((c) => (
                <td key={c.label} className="px-4 py-3 text-right tabular-nums text-ink last:pr-0">{c.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CARD = "rounded-card bg-ivory p-6 shadow-card";

export default async function AudiencePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const period = periodOf((await searchParams).periode);
  const today = todayInZurich();
  const from = addDays(today, -(period - 1));
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(from, -period);

  const [rows, firstDay, [bookings, contacts], [previousBookings, previousContacts]] = await Promise.all([
    loadAudience(previousFrom, today),
    firstMeasuredDay(),
    received(from, today),
    received(previousFrom, previousTo),
  ]);

  const days = dayRange(from, today, addDays);
  const current = summarize(rows, days);
  const previous = summarize(rows, dayRange(previousFrom, previousTo, addDays));
  // Les visites ne se comparent que si la période précédente a été mesurée en entier.
  const comparable = firstDay !== null && firstDay <= previousFrom;
  const { totals } = current;

  const tiles = [
    { label: "Visites", value: totals.visits, previous: comparable ? previous.totals.visits : null },
    { label: "Pages vues", value: totals.views, previous: comparable ? previous.totals.views : null },
    { label: "Réservations reçues", value: bookings, previous: previousBookings },
    { label: "Messages reçus", value: contacts, previous: previousContacts },
  ];
  const points = current.days.map((d) => ({ ...d, label: formatDay(d.day, "long"), tick: tick(d.day) }));
  const measured = totals.views > 0;

  return (
    <div className="max-w-5xl">
      <ScreenHeader
        title="Audience"
        intro="Combien de personnes visitent le site, d'où elles viennent et ce qu'elles y font."
      />

      <nav aria-label="Période" className="mb-6 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={p === 30 ? "/admin/audience" : `/admin/audience?periode=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors ${
              p === period ? "border-ink bg-ink text-ivory" : "border-line bg-ivory text-ink hover:border-ink"
            }`}
          >
            {p} jours
          </Link>
        ))}
      </nav>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label} className={CARD}>
            <span className="block text-sm text-taupe">{t.label}</span>
            <span className="mt-2 block font-display text-4xl text-ink">{number.format(t.value)}</span>
            <Delta current={t.value} previous={t.previous} period={period} />
          </li>
        ))}
      </ul>

      {!measured && (
        <p className={`${CARD} mt-6 text-taupe`}>
          {firstDay === null
            ? "Aucune visite n'a encore été comptée. La mesure démarre dès la prochaine visite du site. Tes propres visites ne comptent pas tant que tu es connectée au back-office."
            : "Aucune visite sur cette période."}
        </p>
      )}

      {measured && (
        <>
          <section aria-labelledby="audience-days" className={`${CARD} mt-6`}>
            <h2 id="audience-days" className="type-h3 text-ink">Visites par jour</h2>
            <div className="mt-6">
              <DailyChart points={points} />
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-terracotta-deep">Voir les chiffres jour par jour</summary>
              <div className="mt-3 max-h-72 overflow-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-line text-taupe">
                    <tr>
                      <th scope="col" className="py-2 pr-4 font-medium">Jour</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Visites</th>
                      <th scope="col" className="py-2 pl-4 text-right font-medium">Pages vues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...points].reverse().map((p) => (
                      <tr key={p.day} className="border-b border-line last:border-b-0">
                        <th scope="row" className="py-2 pr-4 font-normal text-ink">{p.label}</th>
                        <td className="px-4 py-2 text-right tabular-nums text-ink">{p.visits}</td>
                        <td className="py-2 pl-4 text-right tabular-nums text-ink">{p.views}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <section aria-labelledby="audience-sources" className={`${CARD} mt-6`}>
            <h2 id="audience-sources" className="type-h3 text-ink">D&apos;où viennent les visites</h2>
            <div className="mt-4">
              <BreakdownTable
                minWidth="min-w-[32rem]"
                caption="Visites, réservations et messages par provenance"
                first="Provenance"
                rows={current.sources}
                columns={[
                  { label: "Visites", cell: (r) => number.format(r.visits) },
                  { label: "Part", cell: (r) => <Share value={r.visits} total={totals.visits} /> },
                  { label: "Réservations", cell: (r) => r.bookings },
                  { label: "Messages", cell: (r) => r.contacts },
                ]}
              />
            </div>
            <p className="mt-4 text-xs text-taupe">
              Les réservations et messages de ce tableau sont ceux des visites mesurées. Leur total peut être
              inférieur aux chiffres du haut de page, qui comptent tout ce qui a été reçu.
            </p>
          </section>

          {current.campaigns.length > 0 && (
            <section aria-labelledby="audience-campaigns" className={`${CARD} mt-6`}>
              <h2 id="audience-campaigns" className="type-h3 text-ink">Campagnes</h2>
              <div className="mt-4">
                <BreakdownTable
                  minWidth="min-w-[26rem]"
                  caption="Visites, réservations et messages par campagne"
                  first="Campagne"
                  rows={current.campaigns}
                  columns={[
                    { label: "Visites", cell: (r) => number.format(r.visits) },
                    { label: "Réservations", cell: (r) => r.bookings },
                    { label: "Messages", cell: (r) => r.contacts },
                  ]}
                />
              </div>
            </section>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section aria-labelledby="audience-pages" className={`${CARD} min-w-0`}>
              <h2 id="audience-pages" className="type-h3 text-ink">Pages les plus vues</h2>
              <div className="mt-4">
                <BreakdownTable
                  caption="Pages vues par page"
                  first="Page"
                  rows={current.pages.slice(0, 10)}
                  columns={[
                    { label: "Vues", cell: (r) => number.format(r.views) },
                    { label: "Part", cell: (r) => <Share value={r.views} total={totals.views} /> },
                  ]}
                />
              </div>
            </section>
            <section aria-labelledby="audience-devices" className={`${CARD} min-w-0`}>
              <h2 id="audience-devices" className="type-h3 text-ink">Appareils</h2>
              <ul className="mt-4 space-y-4 text-sm text-ink">
                {current.devices.map((d) => (
                  <li key={d.key} className="flex items-center justify-between gap-4">
                    <span>{d.label}</span>
                    <Share value={d.visits} total={totals.visits} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      <section aria-labelledby="audience-link" className={`${CARD} mt-6`}>
        <h2 id="audience-link" className="type-h3 text-ink">Suivre une publicité ou un lien</h2>
        <p className="mt-2 text-sm text-taupe">
          Utilise ce lien dans ta publicité, ta bio ou ta story à la place de l&apos;adresse simple du site. Les
          visites et les réservations qu&apos;il amène apparaîtront ici, sous le nom de la campagne.
        </p>
        <div className="mt-5">
          <TrackingLink siteUrl={getEnv().SITE_URL} />
        </div>
      </section>

      <p className="mt-6 text-xs text-taupe">
        Le site compte ses visites lui-même, sans cookie et sans service extérieur. Seuls des totaux par jour sont
        gardés. Les robots, les personnes connectées au back-office et les navigateurs qui demandent à ne pas être
        suivis ne sont pas comptés, les chiffres réels sont donc un peu plus élevés.
        {firstDay && ` Mesure commencée le ${formatDay(firstDay, "short")}.`}
      </p>
    </div>
  );
}
