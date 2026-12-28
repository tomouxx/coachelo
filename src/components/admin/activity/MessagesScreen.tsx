"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MessageView } from "@/app/api/admin/messages/view";
import { apiFetch, errorMessage } from "@/components/admin/api";
import ScreenHeader from "@/components/admin/ui/ScreenHeader";
import ConfirmDialog from "@/components/admin/ui/ConfirmDialog";
import StatusRegion, { SAVED, type Status } from "@/components/admin/ui/StatusRegion";
import { formatInstant } from "./format";

// Écran Messages : non traités d'abord, puis par date décroissante (specs/05 §5.3, US-38).
// Le texte est rendu en clair, ses sauts de ligne conservés par CSS.

function sortMessages(list: MessageView[]): MessageView[] {
  return [...list].sort(
    (a, b) => Number(a.handled) - Number(b.handled) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
}

export default function MessagesScreen({ initial, onlyOpen = false }: { initial: MessageView[]; onlyOpen?: boolean }) {
  const [messages, setMessages] = useState(initial);
  const [status, setStatus] = useState<Status>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MessageView | null>(null);
  const router = useRouter();
  const open = messages.filter((m) => !m.handled).length;

  async function toggle(m: MessageView) {
    setPendingId(m.id);
    setStatus(null);
    try {
      const saved = await apiFetch<MessageView>("PATCH", `/api/admin/messages/${m.id}`, { handled: !m.handled });
      setMessages((list) => sortMessages(list.map((x) => (x.id === saved.id ? saved : x))));
      setStatus(SAVED);
      router.refresh();
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setPendingId(null);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setPendingId(toDelete.id);
    try {
      await apiFetch("DELETE", `/api/admin/messages/${toDelete.id}`);
      setMessages((list) => list.filter((x) => x.id !== toDelete.id));
      setStatus(SAVED);
      router.refresh();
    } catch (err) {
      setStatus({ tone: "error", text: errorMessage(err) });
    }
    setToDelete(null);
    setPendingId(null);
  }

  return (
    <div className="max-w-4xl">
      <ScreenHeader
        title="Messages"
        intro={open > 0 ? `${open} message${open > 1 ? "s" : ""} à traiter.` : "Tous les messages sont traités."}
      />
      {onlyOpen && (
        <p className="mb-4 text-sm text-taupe">
          Seuls les messages à traiter sont affichés.{" "}
          <Link href="/admin/messages" className="font-medium text-terracotta-deep hover:underline">
            Voir tous les messages
          </Link>
        </p>
      )}
      <StatusRegion status={status} className="mb-4" />
      {messages.length === 0 && <p className="rounded-card bg-ivory p-10 text-center text-taupe shadow-card">Aucun message pour le moment.</p>}
      <ul className="space-y-4">
        {messages.map((m) => {
          const name = `${m.firstName} ${m.lastName}`.trim();
          return (
            <li key={m.id}>
              <article
                aria-labelledby={`message-${m.id}`}
                className={`rounded-card p-6 shadow-card ${m.handled ? "bg-ivory/70" : "border-l-4 border-terracotta bg-ivory"}`}
              >
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 id={`message-${m.id}`} className="type-h4 text-ink">
                      {name}
                      {!m.handled && <span className="ml-2 rounded-full bg-nude px-2 py-0.5 text-xs font-medium text-terracotta-deep">À traiter</span>}
                    </h2>
                    <p className="mt-1 text-sm text-taupe">{formatInstant(m.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="btn-secondary-light" disabled={pendingId === m.id} onClick={() => toggle(m)}>
                      {m.handled ? "Marquer non traité" : "Marquer traité"}
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-field text-terracotta-deep hover:bg-nude"
                      onClick={() => setToDelete(m)}
                      aria-label={`Supprimer le message de ${name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </header>
                <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
                  <dt className="text-taupe">E-mail</dt>
                  <dd className="break-all">
                    <a href={`mailto:${m.email}`} className="underline underline-offset-2">
                      {m.email}
                    </a>
                  </dd>
                  {m.phone && (
                    <>
                      <dt className="text-taupe">Téléphone</dt>
                      <dd>{m.phone}</dd>
                    </>
                  )}
                  {m.topic && (
                    <>
                      <dt className="text-taupe">Sujet</dt>
                      <dd>{m.topic}</dd>
                    </>
                  )}
                </dl>
                <p className="mt-4 whitespace-pre-line break-words text-ink">{m.message}</p>
              </article>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce message ?"
        message="Le message est effacé définitivement."
        pending={pendingId !== null}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
