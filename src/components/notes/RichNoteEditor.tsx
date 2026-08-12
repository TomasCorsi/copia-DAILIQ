import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { useEffect } from "react";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Heading1, Heading2, List, ListOrdered, ListChecks, Quote, Link2,
} from "lucide-react";
import { cn } from "@/lib/utils";

function looksLikeHtml(s: string) {
  return /^\s*<(p|h[1-6]|ul|ol|blockquote|div|br|strong|em|u|s|a)[\s>]/i.test(s);
}

function plainTextToHtml(s: string) {
  const esc = s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const paragraphs = esc.split(/\n{2,}/);
  return paragraphs
    .map((p) => `<p>${p.replace(/\n/g, "<br>") || "<br>"}</p>`)
    .join("");
}

export function htmlToPlainText(html: string): string {
  if (!html) return "";
  if (!looksLikeHtml(html)) return html;
  if (typeof window === "undefined") {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent ?? "").replace(/\s+/g, " ").trim();
}

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
};

export function RichNoteEditor({ value, onChange, placeholder = "Empieza a escribir…" }: Props) {
  const initial = looksLikeHtml(value) ? value : plainTextToHtml(value ?? "");
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] }, link: false }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { class: "underline text-primary" } }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        class:
          "tiptap-body prose prose-sm sm:prose-base max-w-none focus:outline-none min-h-[55vh] " +
          "prose-headings:font-bold prose-p:my-2 prose-ul:my-2 prose-ol:my-2 " +
          "prose-blockquote:border-l-4 prose-blockquote:pl-3 prose-blockquote:italic",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  // Keep external value → editor in sync when the editing target changes.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const next = looksLikeHtml(value) ? value : plainTextToHtml(value ?? "");
    if (next !== current) editor.commands.setContent(next, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  if (!editor) return null;
  return (
    <div className="mt-4">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} placeholder={placeholder} />
      <style>{`
        .tiptap-body p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: hsl(var(--muted-foreground) / 0.6);
          pointer-events: none;
          height: 0;
        }
        .tiptap-body ul[data-type="taskList"] { list-style: none; padding-left: 0; }
        .tiptap-body ul[data-type="taskList"] li { display: flex; gap: 0.5rem; align-items: flex-start; }
        .tiptap-body ul[data-type="taskList"] li > label { user-select: none; margin-top: 0.15rem; }
        .tiptap-body ul[data-type="taskList"] li > div { flex: 1; }
      `}</style>
    </div>
  );
}

function TBtn({
  active, onClick, label, children,
}: { active?: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-label={label}
      className={cn(
        "grid h-9 w-9 place-items-center rounded-lg text-foreground/80 transition active:scale-95",
        active ? "bg-foreground/10 text-foreground" : "hover:bg-foreground/5",
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("URL del enlace", prev ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  return (
    <div className="sticky top-0 z-10 -mx-1 mb-2 flex flex-wrap items-center gap-0.5 rounded-xl border border-border/60 bg-background/95 p-1 backdrop-blur">
      <TBtn label="Negrita" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </TBtn>
      <TBtn label="Cursiva" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </TBtn>
      <TBtn label="Subrayado" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <UnderlineIcon className="h-4 w-4" />
      </TBtn>
      <TBtn label="Tachado" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="h-4 w-4" />
      </TBtn>
      <span className="mx-1 h-6 w-px bg-border/70" />
      <TBtn label="Título 1" active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        <Heading1 className="h-4 w-4" />
      </TBtn>
      <TBtn label="Título 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 className="h-4 w-4" />
      </TBtn>
      <span className="mx-1 h-6 w-px bg-border/70" />
      <TBtn label="Lista con viñetas" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </TBtn>
      <TBtn label="Lista numerada" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </TBtn>
      <TBtn label="Checklist" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()}>
        <ListChecks className="h-4 w-4" />
      </TBtn>
      <span className="mx-1 h-6 w-px bg-border/70" />
      <TBtn label="Cita" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="h-4 w-4" />
      </TBtn>
      <TBtn label="Enlace" active={editor.isActive("link")} onClick={setLink}>
        <Link2 className="h-4 w-4" />
      </TBtn>
    </div>
  );
}