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

function list(nodes: RichNode[] | undefined): ReactNode[] {
  return (nodes ?? []).map((child, i) => renderNode(child, i));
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

/** Rend un nœud validé. Un type absent de la table de specs/05 §7.3 ne rend rien. */
function renderNode(node: RichNode, key: number): ReactNode {
  switch (node.type) {
    case "paragraph":
      return <p key={key} className={alignClass(node.attrs?.textAlign)}>{list(node.content)}</p>;
    case "heading":
      return <h3 key={key} className={alignClass(node.attrs.textAlign)}>{list(node.content)}</h3>;
    case "bulletList":
      return <ul key={key}>{list(node.content)}</ul>;
    case "orderedList":
      return <ol key={key}>{list(node.content)}</ol>;
    case "listItem":
      return <li key={key}>{list(node.content)}</li>;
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

/** Document stocké rendu, ou rien : un document refusé par le schéma est ignoré et journalisé. */
export function RichText(props: { raw: string; className?: string }): ReactElement | null {
  let doc: RichDoc | null;
  try {
    doc = parseRichText(props.raw);
  } catch {
    console.warn("richtext: document ignoré");
    return null;
  }
  if (!doc) return null;
  return <div className={props.className}>{list(doc.content)}</div>;
}
