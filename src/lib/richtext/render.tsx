import { Fragment, type ReactElement, type ReactNode } from "react";
import { richDocSchema, type RichMark } from "./schema";

// Rendu serveur d'un document de texte riche (specs/05 §7.3). Aucun HTML
// n'est interprété : chaque nœud devient un élément React.

type Node = { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; content?: unknown; marks?: unknown };

function alignClass(node: Node): string | undefined {
  const align = node.attrs?.textAlign;
  if (align === "center") return "text-center";
  if (align === "justify") return "rt-justify";
  return undefined;
}

function children(node: Node): ReactNode[] {
  return Array.isArray(node.content) ? node.content.map((child, i) => renderNode(child as Node, i)) : [];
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

/** Rend un nœud. Un type absent de la table de specs/05 §7.3 ne rend rien. */
export function renderNode(node: Node, key: number): ReactNode {
  switch (node.type) {
    case "paragraph":
      return <p key={key} className={alignClass(node)}>{children(node)}</p>;
    case "heading":
      return <h3 key={key} className={alignClass(node)}>{children(node)}</h3>;
    case "bulletList":
      return <ul key={key}>{children(node)}</ul>;
    case "orderedList":
      return <ol key={key}>{children(node)}</ol>;
    case "listItem":
      return <li key={key}>{children(node)}</li>;
    case "hardBreak":
      return <br key={key} />;
    case "text": {
      if (typeof node.text !== "string") return null;
      const marks = Array.isArray(node.marks) ? (node.marks as RichMark[]) : [];
      const content = marks.reduce<ReactNode>((acc, mark, i) => applyMark(acc, mark, i), node.text);
      return <Fragment key={key}>{content}</Fragment>;
    }
    default:
      return null;
  }
}

export function RichText(props: { raw: string; className?: string }): ReactElement | null {
  if (props.raw === "") return null;
  let data: unknown;
  try {
    data = JSON.parse(props.raw);
  } catch {
    data = undefined;
  }
  const result = richDocSchema.safeParse(data);
  if (!result.success) {
    console.warn("richtext: document ignoré");
    return null;
  }
  return <div className={props.className}>{result.data.content.map((n, i) => renderNode(n as Node, i))}</div>;
}
