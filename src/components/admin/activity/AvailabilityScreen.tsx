"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { ExceptionView } from "@/app/api/admin/availability-exceptions/schema";
import type { RuleView } from "@/app/api/admin/availability-rules/schema";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ScreenHeader from "@/components/admin/settings/ScreenHeader";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import Switch from "@/components/admin/ui/Switch";
import ExceptionsPanel from "./ExceptionsPanel";
import { formatTime, WEEKDAYS } from "./format";
import RuleEditor from "./RuleEditor";

// Écran Disponibilités : sept colonnes du lundi au dimanche, plusieurs plages par
// jour (US-32), puis les exceptions datées (specs/05 §5.2).

function sortRules(rules: RuleView[]): RuleView[] {
  return [...rules].sort((a, b) => a.weekday - b.weekday || a.startMin - b.startMin);
}

export default function AvailabilityScreen({
  rules: initialRules,
  exceptions,
  today,
}: {
  rules: RuleView[];
  exceptions: ExceptionView[];
  today: string;
}) {
  const [rules, setRules] = useState(() => sortRules(initialRules));
  const [editing, setEditing] = useState<string | null>(null); // id d'une plage, ou "new-<jour>"
  const [status, setStatus] = useState<Status>(null);
  const [toDelete, setToDelete] = useState<RuleView | null>(null);
  const [pending, setPending] = useState(false);

  function saved(rule: RuleView) {
    setRules((list) => sortRules([...list.filter((r) => r.id !== rule.id), rule]));
    setEditing(null);
    setStatus(SAVED);
  }

  async function toggle(rule: RuleView, active: boolean) {
    setStatus(null);
    try {
      saved(await apiFetch<RuleView>("PATCH", `/api/admin/availability-rules/${rule.id}`, { active }));
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPending(true);
    try {
      await apiFetch("DELETE", `/api/admin/availability-rules/${toDelete.id}`);
      setRules((list) => list.filter((r) => r.id !== toDelete.id));
      setStatus(SAVED);
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPending(false);
  }

  return (
    <div className="max-w-7xl">
      <ScreenHeader
        title="Disponibilités"
        intro="Tes plages de chaque semaine. Les créneaux proposés à la réservation en découlent, par pas de 15 minutes."
      />
      <StatusRegion status={status} className="mb-4" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {WEEKDAYS.map((label, index) => {
          const weekday = index + 1;
          const dayRules = rules.filter((r) => r.weekday === weekday);
          return (
            <section key={weekday} aria-labelledby={`day-${weekday}`} className="space-y-3 rounded-card bg-ivory p-4 shadow-card">
              <h2 id={`day-${weekday}`} className="type-h4 text-ink">
                {label}
              </h2>
              {dayRules.length === 0 && <p className="text-sm text-taupe">Aucune plage.</p>}
              <ul className="space-y-2">
                {dayRules.map((r) => {
                  const text = `${formatTime(r.startMin)} à ${formatTime(r.endMin)}`;
                  return (
                    <li key={r.id}>
                      {editing === r.id ? (
                        <RuleEditor weekday={weekday} rule={r} onSaved={saved} onCancel={() => setEditing(null)} onStatus={setStatus} />
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-field border border-line px-3 py-2">
                          <span className={`text-sm ${r.active ? "text-ink" : "text-taupe line-through"}`}>{text}</span>
                          <span className="flex items-center gap-1">
                            <Switch
                              id={`rule-active-${r.id}`}
                              checked={r.active}
                              onChange={(v) => toggle(r, v)}
                              label={`${label}, ${text} : ${r.active ? "active" : "désactivée"}`}
                            />
                            <button
                              type="button"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-field hover:bg-nude"
                              onClick={() => setEditing(r.id)}
                              aria-label={`Modifier la plage ${text} du ${label.toLowerCase()}`}
                            >
                              <Pencil className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                              onClick={() => setToDelete(r)}
                              aria-label={`Supprimer la plage ${text} du ${label.toLowerCase()}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {editing === `new-${weekday}` ? (
                <RuleEditor weekday={weekday} onSaved={saved} onCancel={() => setEditing(null)} onStatus={setStatus} />
              ) : (
                <button
                  type="button"
                  className="inline-flex items-center gap-2 text-sm font-medium text-terracotta-deep hover:underline"
                  onClick={() => setEditing(`new-${weekday}`)}
                >
                  <Plus className="h-4 w-4" aria-hidden /> Ajouter une plage
                </button>
              )}
            </section>
          );
        })}
      </div>

      <ExceptionsPanel initial={exceptions} today={today} />

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer cette plage ?"
        message="Les créneaux de cette plage ne seront plus proposés. Les réservations déjà prises restent en place."
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
