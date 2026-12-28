import type { Metadata } from "next";
import { listMessages } from "@/app/api/admin/messages/view";
import MessagesScreen from "@/components/admin/activity/MessagesScreen";
import { messageFiltersFromParams } from "@/components/admin/activity/filters";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = messageFiltersFromParams(await searchParams);
  return <MessagesScreen initial={await listMessages(filters)} onlyOpen={filters.handled === false} />;
}
