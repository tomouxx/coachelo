import type { Metadata } from "next";
import Sidebar from "@/components/admin/Sidebar";
import { requireAdminPage } from "@/lib/auth/session";
import { isBlogEnabled } from "@/lib/blog";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Back-office",
  robots: { index: false, follow: false },
};

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage();
  const [unreadMessages, blogEnabled] = await Promise.all([
    prisma.contactMessage.count({ where: { handled: false } }),
    isBlogEnabled(),
  ]);

  return (
    <div className="min-h-screen bg-ivory lg:flex">
      <Sidebar userName={session.name} unreadMessages={unreadMessages} blogEnabled={blogEnabled} />
      <main id="contenu" className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12">
        {children}
      </main>
    </div>
  );
}
