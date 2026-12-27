import { MotionRoot } from "@/components/motion/MotionRoot";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";

// Gabarit commun des pages publiques (specs/06 §2.2).

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-6 focus:py-3 focus:text-ivory"
      >
        Aller au contenu
      </a>
      <Header />
      <MotionRoot>
        <main id="contenu">{children}</main>
      </MotionRoot>
      <Footer />
    </>
  );
}
