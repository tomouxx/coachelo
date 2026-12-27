import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import Script from "next/script";
import { getEnv } from "@/lib/env";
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

// Provisoire : valeurs par défaut du registre (specs/02 §4.2) en attendant
// getSettings() (T1.4), qui fournira seo.*, brand.* et home.hero.image.
const DEFAULTS = {
  "brand.name": "Élodie Duhayon",
  "brand.title": "Coach sportive & Nutrition",
  "seo.title": "Élodie Duhayon · Coach sportive & Nutrition à Cugy",
  "seo.description":
    "Coaching sportif et nutrition en salle à Cugy, en extérieur et en ligne. Élodie Duhayon, infirmière diplômée et Fitness Trainer certifiée.",
};

export async function generateMetadata(): Promise<Metadata> {
  const s = DEFAULTS;
  return {
    metadataBase: new URL(getEnv().SITE_URL),
    title: { default: s["seo.title"], template: `%s · ${s["brand.name"]}` },
    description: s["seo.description"],
    openGraph: {
      type: "website",
      locale: "fr_CH",
      siteName: `${s["brand.name"]} · ${s["brand.title"]}`,
    },
    icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
    robots: { index: true, follow: true },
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
