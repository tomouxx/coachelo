import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { safeReturnPath } from "@/lib/auth/return-path";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { retour } = await searchParams;
  const target = safeReturnPath(typeof retour === "string" ? retour : null);
  if (await readSession()) redirect(target);

  return (
    <main id="contenu" className="flex min-h-screen items-center justify-center bg-ivory px-4 py-12">
      <div className="card w-full max-w-md p-8 sm:p-10">
        <p className="type-label text-terracotta-deep">Back-office</p>
        <h1 className="type-h3 mt-2 text-ink">Connexion</h1>
        <LoginForm target={target} />
      </div>
    </main>
  );
}
