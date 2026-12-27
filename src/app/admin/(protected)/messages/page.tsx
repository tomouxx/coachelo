import type { Metadata } from "next";
import { listMessages } from "@/app/api/admin/messages/view";
import MessagesScreen from "@/components/admin/activity/MessagesScreen";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  return <MessagesScreen initial={await listMessages()} />;
}
