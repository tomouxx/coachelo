import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import Script from "next/script";
import { verificationMeta } from "@/components/site/seo";
import { getEnv } from "@/lib/env";
import { mediaUrl } from "@/lib/media/store";
import { getSettings } from "@/lib/settings/store";
import "./globals.css";

const display = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const text = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-text",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const image = mediaUrl(s["home.hero.image"]);
  // Icône de l'onglet : le logo téléversé dans Identité, sinon l'icône du dépôt.
  const logo = mediaUrl(s["brand.logo"]?.trim());
  return {
    metadataBase: new URL(getEnv().SITE_URL),
    title: { default: s["seo.title"], template: `%s · ${s["brand.name"]}` },
    description: s["seo.description"],
    openGraph: {
      type: "website",
      locale: "fr_CH",
      siteName: `${s["brand.name"]} · ${s["brand.title"]}`,
      ...(image ? { images: [image] } : {}),
    },
    icons: logo ? { icon: logo, apple: logo } : { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
    robots: { index: true, follow: true },
    // Adresse de référence de chaque page : son propre chemin, sans paramètres.
    alternates: { canonical: "./" },
    verification: verificationMeta(s),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const plausible = getEnv().PLAUSIBLE_DOMAIN;
  return (
    <html lang="fr" data-scroll-behavior="smooth" className={`${display.variable} ${text.variable}`}>
      <body className="bg-ivory font-text text-ink antialiased">
        {children}
        {plausible && (
          <Script defer data-domain={plausible} src="https://plausible.io/js/script.js" />
        )}
      </body>
    </html>
  );
}
