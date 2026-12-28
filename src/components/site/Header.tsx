import { getSettings } from "@/lib/settings/store";
import { HeaderView } from "./HeaderView";
import { buildNav } from "./nav";
import { SiteImage } from "./SiteImage";

// En-tête collant du site public (specs/06 §2.3) : lit les réglages et
// délègue l'affichage à `HeaderView`.

export async function Header() {
  const s = await getSettings();
  const name = s["brand.name"];
  const logo = s["brand.logo"].trim();

  return (
    <HeaderView
      name={name}
      title={s["brand.title"]}
      logo={logo ? <SiteImage mediaId={logo} fallback="portrait" alt={name} className="h-10 w-auto" /> : null}
      nav={buildNav(s)}
    />
  );
}
