import { Fragment, type ReactElement, type ReactNode } from "react";
import {
  parseRichText,
  type RichBlock,
  type RichDoc,
  type RichInline,
  type RichListItem,
  type RichMark,
} from "./schema";

// Rendu serveur d'un document de texte riche (specs/05 §7.3). Aucun HTML
// n'est interprété : chaque nœud, déjà validé par parseRichText, devient un
// élément React.

type RichNode = RichBlock | RichListItem | RichInline;

function alignClass(align: string | null | undefined): string | undefined {
  if (align === "center") return "text-center";
  if (align === "justify") return "rt-justify";
  return undefined;
}

type HeadingLevel = 2 | 3;

function list(nodes: RichNode[] | undefined, level: HeadingLevel): ReactNode[] {
  return (nodes ?? []).map((child, i) => renderNode(child, i, level));
}

function applyMark(content: ReactNode, mark: RichMark, key: number): ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong key={key}>{content}</strong>;
    case "italic":
      return <em key={key}>{content}</em>;
    case "link": {
      const href = mark.attrs.href;
      const external = !/^mailto:/i.test(href);
      return (
        <a key={key} href={href} rel="noopener noreferrer" target={external ? "_blank" : undefined}>
          {content}
        </a>
      );
    }
    default:
      return content;
  }
}

/**
 * Rend un nœud validé. Un type absent de la table de specs/05 §7.3 ne rend
 * rien. Un titre prend le niveau demandé par la page (h3 par défaut).
 */
function renderNode(node: RichNode, key: number, level: HeadingLevel): ReactNode {
  switch (node.type) {
    case "paragraph":
      return <p key={key} className={alignClass(node.attrs?.textAlign)}>{list(node.content, level)}</p>;
    case "heading": {
      const Heading = level === 2 ? "h2" : "h3";
      return <Heading key={key} className={alignClass(node.attrs.textAlign)}>{list(node.content, level)}</Heading>;
    }
    case "bulletList":
      return <ul key={key}>{list(node.content, level)}</ul>;
    case "orderedList":
      return <ol key={key}>{list(node.content, level)}</ol>;
    case "listItem":
      return <li key={key}>{list(node.content, level)}</li>;
    case "hardBreak":
      return <br key={key} />;
    case "text": {
      const content = (node.marks ?? []).reduce<ReactNode>((acc, mark, i) => applyMark(acc, mark, i), node.text);
      return <Fragment key={key}>{content}</Fragment>;
    }
    default:
      return null;
  }
}

interface RichTextBase {
  className?: string;
  /** Niveau des titres, pour suivre la hiérarchie de la page (specs/06 §9). */
  headingLevel?: HeadingLevel;
}

export type RichTextProps = RichTextBase & ({ raw: string; doc?: never } | { doc: RichDoc; raw?: never });

/**
 * Document rendu : `doc` déjà validé, ou `raw` stocké, analysé ici. Un
 * document refusé par le schéma est ignoré et journalisé.
 */
export function RichText(props: RichTextProps): ReactElement | null {
  let doc: RichDoc | null;
  if (props.doc) {
    doc = props.doc;
  } else {
    try {
      doc = parseRichText(props.raw ?? "");
    } catch {
      console.warn("richtext: document ignoré");
      return null;
    }
  }
  if (!doc) return null;
  return <div className={props.className}>{list(doc.content, props.headingLevel ?? 3)}</div>;
}
