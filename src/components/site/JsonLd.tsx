import { jsonLdText } from "./seo";

/**
 * Données structurées dans une balise `<script type="application/ld+json">`
 * (specs/06 §2.6). Seul endroit hors du blog où du texte est injecté tel
 * quel : `jsonLdText` échappe `<`, le contenu ne peut donc pas fermer la balise.
 */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />;
}
