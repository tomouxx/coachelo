"use client";

import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { EditorContent, useEditor, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Redo2,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RichText } from "@/lib/richtext/render";

// Éditeur de texte riche (specs/05 §7.2) : reçoit et émet une chaîne JSON,
// vide quand le document ne contient rien.

const HREF_RE = /^(https?:\/\/|mailto:)/i;

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
  }),
  Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] }),
  TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "justify"] }),
];

function toContent(raw: string): JSONContent | string {
  if (!raw) return "";
  try {
    const data = JSON.parse(raw) as unknown;
    return typeof data === "object" && data !== null ? (data as JSONContent) : "";
  } catch {
    return "";
  }
}

function serialize(editor: Editor): string {
  return editor.isEmpty ? "" : JSON.stringify(editor.getJSON());
}

interface Tool {
  label: string;
  icon: LucideIcon;
  run: (e: Editor) => void;
  active?: (e: Editor) => boolean;
  enabled?: (e: Editor) => boolean;
}

const TOOLS: Tool[] = [
  { label: "Gras", icon: Bold, run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive("bold") },
  { label: "Italique", icon: Italic, run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive("italic") },
  {
    label: "Titre",
    icon: Heading3,
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    active: (e) => e.isActive("heading", { level: 3 }),
  },
  { label: "Liste à puces", icon: List, run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive("bulletList") },
  { label: "Liste numérotée", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive("orderedList") },
  {
    label: "Aligner à gauche",
    icon: AlignLeft,
    run: (e) => e.chain().focus().setTextAlign("left").run(),
    active: (e) => e.isActive({ textAlign: "left" }),
  },
  {
    label: "Centrer",
    icon: AlignCenter,
    run: (e) => e.chain().focus().setTextAlign("center").run(),
    active: (e) => e.isActive({ textAlign: "center" }),
  },
  {
    label: "Justifier",
    icon: AlignJustify,
    run: (e) => e.chain().focus().setTextAlign("justify").run(),
    active: (e) => e.isActive({ textAlign: "justify" }),
  },
];

const HISTORY: Tool[] = [
  { label: "Annuler", icon: Undo2, run: (e) => e.chain().focus().undo().run(), enabled: (e) => e.can().undo() },
  { label: "Rétablir", icon: Redo2, run: (e) => e.chain().focus().redo().run(), enabled: (e) => e.can().redo() },
];

const BTN = "inline-flex h-9 w-9 items-center justify-center rounded-field text-ink hover:bg-nude disabled:opacity-40";
const ACTIVE = "bg-nude text-terracotta-deep";

function ToolButton({ tool, editor }: { tool: Tool; editor: Editor }) {
  const Icon = tool.icon;
  const pressed = tool.active ? tool.active(editor) : undefined;
  return (
    <button
      type="button"
      className={`${BTN} ${pressed ? ACTIVE : ""}`}
      aria-label={tool.label}
      title={tool.label}
      aria-pressed={pressed}
      disabled={tool.enabled ? !tool.enabled(editor) : false}
      onClick={() => tool.run(editor)}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

function LinkPanel({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [href, setHref] = useState(() => String(editor.getAttributes("link").href ?? ""));
  const [error, setError] = useState("");

  function apply() {
    const value = href.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (value === "") {
      chain.unsetLink().run();
      onClose();
      return;
    }
    if (!HREF_RE.test(value) || value.length > 500) {
      setError("L'adresse doit commencer par https://, http:// ou mailto:.");
      return;
    }
    chain.setLink({ href: value }).run();
    onClose();
  }

  return (
    <div className="flex flex-wrap items-start gap-2 border-b border-line p-2">
      <div className="min-w-0 flex-1">
        <label htmlFor="rt-link" className="sr-only">
          Adresse du lien
        </label>
        <input
          id="rt-link"
          type="url"
          className="field h-10"
          placeholder="https://"
          value={href}
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "rt-link-error" : undefined}
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
            if (e.key === "Escape") onClose();
          }}
        />
        {error && (
          <p id="rt-link-error" className="mt-1 text-sm text-terracotta-deep">
            {error}
          </p>
        )}
      </div>
      <button type="button" className="btn-secondary-light min-h-10" onClick={apply}>
        Appliquer
      </button>
      <button type="button" className="min-h-10 px-3 text-sm text-ink underline" onClick={onClose}>
        Fermer
      </button>
    </div>
  );
}

export default function RichTextEditor({
  id,
  value,
  onChange,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
}) {
  const lastEmitted = useRef(value);
  const onChangeRef = useRef(onChange);
  const [linkOpen, setLinkOpen] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: toContent(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class: "text-long min-h-40 space-y-3 px-4 py-3 text-ink focus:outline-none [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_h3]:type-h4 [&_a]:underline",
      },
    },
    onUpdate({ editor: e }) {
      const next = serialize(e);
      lastEmitted.current = next;
      onChangeRef.current(next);
    },
  });

  useEffect(() => {
    if (!editor || value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.commands.setContent(toContent(value), false);
  }, [editor, value]);

  return (
    <div className="space-y-3">
      <div className="rounded-field border border-line bg-ivory">
        {editor && (
          <div role="toolbar" aria-label="Mise en forme" className="flex flex-wrap items-center gap-1 border-b border-line p-2">
            {TOOLS.map((tool) => (
              <ToolButton key={tool.label} tool={tool} editor={editor} />
            ))}
            <button
              type="button"
              className={`${BTN} ${editor.isActive("link") || linkOpen ? ACTIVE : ""}`}
              aria-label="Lien"
              title="Lien"
              aria-pressed={editor.isActive("link")}
              aria-expanded={linkOpen}
              onClick={() => setLinkOpen((v) => !v)}
            >
              <LinkIcon className="h-4 w-4" aria-hidden />
            </button>
            <span className="mx-1 h-6 w-px bg-line" aria-hidden />
            {HISTORY.map((tool) => (
              <ToolButton key={tool.label} tool={tool} editor={editor} />
            ))}
          </div>
        )}
        {editor && linkOpen && <LinkPanel editor={editor} onClose={() => setLinkOpen(false)} />}
        <EditorContent editor={editor} />
      </div>
      <div className="rounded-field border border-dashed border-line bg-nude/40 px-4 py-3">
        <p className="type-label mb-2 text-taupe">Aperçu</p>
        {value ? (
          <RichText raw={value} className="text-long space-y-3 text-ink [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_h3]:type-h4 [&_a]:underline" />
        ) : (
          <p className="text-sm text-taupe">Aucun texte.</p>
        )}
      </div>
    </div>
  );
}
