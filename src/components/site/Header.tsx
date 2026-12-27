import Link from "next/link";
import { getSettings } from "@/lib/settings/store";
import { HeaderNav } from "./HeaderNav";
import { buildNav } from "./nav";
import { SiteImage } from "./SiteImage";

// En-tête collant du site public (specs/06 §2.3).

export async function Header() {
  const s = await getSettings();
  const name = s["brand.name"];
  const logo = s["brand.logo"].trim();

  return (
    <header className="sticky top-0 z-40 h-header bg-ivory/80 backdrop-blur-md">
      <div className="container-site relative flex h-full items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-4">
          {logo ? (
            <SiteImage mediaId={logo} fallback="portrait" alt={name} className="h-10 w-auto" />
          ) : (
            <span className="font-display text-2xl leading-none text-ink">{name}</span>
          )}
          {s["brand.title"] && (
            <span className="hidden text-[11px] font-medium uppercase tracking-[0.18em] text-taupe sm:inline [font-variant-caps:all-small-caps]">
              {s["brand.title"]}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-4 lg:gap-8">
          <HeaderNav items={buildNav(s)} />
          <Link href="/reservation" className="btn-primary hidden sm:inline-flex">
            Réserver
          </Link>
        </div>
      </div>
    </header>
  );
}
