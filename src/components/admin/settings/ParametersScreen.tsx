"use client";

import { useState } from "react";
import SaveBar from "@/components/admin/ui/SaveBar";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import StatusRegion from "@/components/admin/ui/StatusRegion";
import Tabs, { syncTabInUrl, tabIds, type Tab } from "@/components/admin/ui/Tabs";
import type { SettingDef, Settings } from "@/lib/settings/registry";
import AccountsPanel, { type AccountView } from "./AccountsPanel";
import PasswordForm from "./PasswordForm";
import SettingInput from "./SettingInput";
import { useSettingsForm } from "./useSettingsForm";

// Écran Paramètres : Rubriques, Mon compte, Comptes (specs/05 §2 et §6).

const TABS: Tab[] = [
  { slug: "rubriques", label: "Rubriques" },
  { slug: "mon-compte", label: "Mon compte" },
  { slug: "comptes", label: "Comptes" },
];

export default function ParametersScreen({
  defs,
  values,
  session,
  accounts,
  initialTab,
}: {
  defs: SettingDef[];
  values: Settings;
  session: { userId: string; name: string; email: string };
  accounts: AccountView[];
  initialTab?: string;
}) {
  const form = useSettingsForm(values);
  const [active, setActive] = useState(TABS.some((t) => t.slug === initialTab) ? initialTab! : TABS[0].slug);
  const ids = tabIds("parametres", active);

  function select(slug: string) {
    setActive(slug);
    syncTabInUrl(slug);
  }

  return (
    <div className="max-w-3xl">
      <ScreenHeader title="Paramètres" intro="Les rubriques du site, ton compte et les accès au back-office." />
      <Tabs prefix="parametres" tabs={TABS} active={active} onSelect={select} label="Paramètres" />

      <section id={ids.panel} role="tabpanel" aria-labelledby={ids.tab} className="mt-6 rounded-card bg-ivory p-6 shadow-card sm:p-8">
        {active === "rubriques" && (
          <div className="divide-y divide-line">
            {defs.map((d) => (
              <SettingInput
                key={d.key}
                def={d}
                value={form.values[d.key] ?? ""}
                error={form.errors[d.key]}
                onChange={(v) => form.set(d.key, v)}
                library={[]}
                onLibraryChange={() => {}}
              />
            ))}
          </div>
        )}
        {active === "mon-compte" && (
          <div className="space-y-8">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-taupe">Nom</dt>
                <dd className="font-medium text-ink">{session.name}</dd>
              </div>
              <div>
                <dt className="text-sm text-taupe">E-mail</dt>
                <dd className="font-medium text-ink">{session.email}</dd>
              </div>
            </dl>
            <PasswordForm />
          </div>
        )}
        {active === "comptes" && <AccountsPanel accounts={accounts} currentUserId={session.userId} />}
      </section>

      <StatusRegion status={form.status} className="mt-4" />
      <SaveBar dirty={form.dirty} pending={form.pending} onSave={() => form.save()} onCancel={form.cancel} />
    </div>
  );
}
