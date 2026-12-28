import { CrossFade } from "@/components/motion/CrossFade";
import { PinnedScene } from "@/components/motion/PinnedScene";
import type { Settings } from "@/lib/settings/types";
import { SiteImage } from "../SiteImage";
import { stepNumber } from "./content";
import { Eyebrow, PIN_FIT, PIN_SCREEN } from "./parts";

// Scène 3, trois lieux (specs/06 §5, règle 1) : les trois lieux des réglages
// places.*, aucun autre. Les légendes numérotées à gauche, les photos qui se
// relaient à droite, chacune avec son texte.

const PLACES = [
  { label: "places.gym", text: "home.places.gymText", image: "home.places.gymImage", photo: "place-gym" },
  { label: "places.outdoor", text: "home.places.outdoorText", image: "home.places.outdoorImage", photo: "place-outdoor" },
  { label: "places.online", text: "home.places.onlineText", image: "home.places.onlineImage", photo: "place-online" },
] as const;

export function PlacesScene({ s }: { s: Settings }) {
  const items = PLACES.map((p, i) => ({
    caption: (
      <p className="flex items-baseline gap-4">
        <span className="type-label text-terracotta-deep">{stepNumber(i)}</span>
        <span className="type-h4">{s[p.label]}</span>
      </p>
    ),
    image: (
      <div className="relative bg-ink">
        <SiteImage
          mediaId={s[p.image]}
          fallback="scene-dark"
          photo={p.photo}
          className="aspect-[4/3] max-h-[45vh] w-full object-cover lg:aspect-[4/5] lg:max-h-[70vh]"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/75 to-transparent p-6 pt-16 text-ivory sm:p-8 sm:pt-20">
          <h3 className="type-h3">{s[p.label]}</h3>
          {s[p.text] && <p className="type-small mt-2 max-w-md text-ivory/90">{s[p.text]}</p>}
        </div>
      </div>
    ),
  }));

  return (
    <PinnedScene heightVh={325} id="lieux" className={`bg-ivory text-ink ${PIN_FIT}`}>
      <div className={`container-site grid content-center ${PIN_SCREEN} gap-6 py-20 lg:grid-cols-2 lg:items-center lg:gap-x-16 lg:gap-y-10`}>
        <header className="lg:col-start-1 lg:self-end">
          <Eyebrow>{s["home.places.eyebrow"]}</Eyebrow>
          <h2 className="type-h2 mt-4">{s["home.places.title"]}</h2>
        </header>
        <CrossFade
          items={items}
          className="contents"
          captionsClassName="flex flex-col gap-3 lg:col-start-1 lg:gap-5 lg:self-start"
          framesClassName="lg:col-start-2 lg:row-span-2 lg:row-start-1"
        />
      </div>
    </PinnedScene>
  );
}
