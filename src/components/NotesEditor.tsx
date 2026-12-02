/**
 * Notes Editor — a small word processor for the Progress Checker.
 *
 * Notes are kept as HTML in the local ledger so formatting survives a reload.
 * The editor is a contentEditable surface driven by the browser's formatting
 * commands: no dependency, and the shortcuts people already know (Ctrl+B,
 * Ctrl+I, Ctrl+U) work as expected. Stored HTML is run through an allowlist on
 * the way in and on the way out, because it comes from localStorage and is
 * treated as markup when it is shown again.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  FileText,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  X,
} from 'lucide-react';

export interface NotesPalette {
  text: string;
  muted: string;
  card: string;
  subtle: string;
  border: string;
  accent: string;
  accentText: string;
}

const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br', 'p', 'div', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'blockquote', 'span', 'hr', 'sub', 'sup',
]);

const DROP_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input',
  'button', 'select', 'textarea', 'video', 'audio', 'link', 'meta', 'img',
]);

/**
 * Keep the formatting, discard everything else. Unknown tags are unwrapped so
 * their text survives; dangerous ones are dropped with their contents. Only
 * plain text is ever emitted for a tag we do not recognise.
 */
export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    // Server-side or test environment: nothing can safely be parsed as markup.
    return html.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch] ?? ch);
  }

  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const result = document.createElement('div');

  const walk = (from: Node, into: HTMLElement) => {
    if (from.nodeType === Node.TEXT_NODE) {
      into.appendChild(document.createTextNode(from.textContent ?? ''));
      return;
    }
    if (from.nodeType !== Node.ELEMENT_NODE) return;
    const element = from as HTMLElement;
    const tag = element.tagName.toLowerCase();
    if (DROP_TAGS.has(tag)) return;
    if (ALLOWED_TAGS.has(tag)) {
      const clean = document.createElement(tag);
      for (const child of Array.from(element.childNodes)) walk(child, clean);
      into.appendChild(clean);
      return;
    }
    for (const child of Array.from(element.childNodes)) walk(child, into);
  };

  for (const child of Array.from(parsed.body.childNodes)) walk(child, result);
  return result.innerHTML;
}

/** Plain text for the one-line preview on the card that opened the editor. */
export function notePreview(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ToolButton {
  label: string;
  icon: typeof Bold;
  command: string;
  value?: string;
}

const GROUPS: ToolButton[][] = [
  [
    { label: 'Bold', icon: Bold, command: 'bold' },
    { label: 'Italic', icon: Italic, command: 'italic' },
    { label: 'Underline', icon: Underline, command: 'underline' },
    { label: 'Strikethrough', icon: Strikethrough, command: 'strikeThrough' },
  ],
  [
    { label: 'Heading', icon: Heading2, command: 'formatBlock', value: '<h2>' },
    { label: 'Remove formatting', icon: RemoveFormatting, command: 'removeFormat' },
  ],
  [
    { label: 'Bulleted list', icon: List, command: 'insertUnorderedList' },
    { label: 'Numbered list', icon: ListOrdered, command: 'insertOrderedList' },
  ],
  [
    { label: 'Align left', icon: AlignLeft, command: 'justifyLeft' },
    { label: 'Align centre', icon: AlignCenter, command: 'justifyCenter' },
    { label: 'Align right', icon: AlignRight, command: 'justifyRight' },
  ],
  [
    { label: 'Undo', icon: Undo2, command: 'undo' },
    { label: 'Redo', icon: Redo2, command: 'redo' },
  ],
];

export function NotesEditor({
  title,
  subtitle,
  value,
  palette,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  value: string;
  palette: NotesPalette;
  onSave: (html: string) => void;
  onClose: () => void;
}) {
  const initialHtml = useMemo(() => sanitizeHtml(value || ''), [value]);
  const editorRef = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(() => {
    const text = notePreview(initialHtml);
    return { words: text ? text.split(/\s+/).length : 0, characters: text.length };
  });

  useEffect(() => {
    editorRef.current?.focus();
  }, []);

  const refreshCount = () => {
    const text = notePreview(editorRef.current?.innerText ?? '');
    setCount({ words: text ? text.split(/\s+/).length : 0, characters: text.length });
  };

  /* preventDefault keeps the caret selection inside the document while the
     toolbar button takes the click. */
  const apply = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    refreshCount();
  };

  const save = () => {
    const html = editorRef.current?.innerHTML ?? '';
    const text = notePreview(editorRef.current?.innerText ?? '');
    onSave(text ? sanitizeHtml(html) : '');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border my-3 flex flex-col max-h-[94vh]"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 px-4 py-3 border-b"
          style={{ borderColor: palette.border }}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${palette.accent}26`, color: palette.accent }}
            >
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold truncate" style={{ color: palette.text }}>
                {title}
              </p>
              <p className="text-[0.8rem]" style={{ color: palette.muted }}>
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes"
            className="p-1.5 rounded-lg cursor-pointer shrink-0"
            style={{ color: palette.muted }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 px-3 py-2 border-b"
          style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
        >
          {GROUPS.map((group, index) => (
            <div key={index} className="flex items-center gap-0.5">
              {index > 0 && (
                <span className="w-px h-5 mx-1.5" style={{ backgroundColor: palette.border }} />
              )}
              {group.map(({ label, icon: Icon, command, value }) => (
                <button
                  key={label}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => apply(command, value)}
                  title={label}
                  aria-label={label}
                  className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors hover:brightness-90"
                  style={{ color: palette.text }}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          ))}
        </div>

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Notes document"
          onInput={refreshCount}
          dangerouslySetInnerHTML={{ __html: initialHtml }}
          className="flex-1 min-h-[46vh] overflow-y-auto px-5 py-4 text-base leading-relaxed outline-none"
          style={{ color: palette.text, caretColor: palette.accent }}
        />

        <div
          className="flex flex-wrap items-center gap-3 px-4 py-2.5 border-t"
          style={{ borderColor: palette.border }}
        >
          <span className="font-mono text-[0.8rem]" style={{ color: palette.muted }}>
            {count.words} words · {count.characters} characters
          </span>
          <span className="text-[0.8rem] hidden sm:inline" style={{ color: palette.muted }}>
            Ctrl+B / I / U work here too.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg border text-sm font-bold cursor-pointer"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold cursor-pointer"
              style={{ backgroundColor: palette.accent, color: palette.accentText }}
            >
              <Check className="w-4 h-4" />
              Save notes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
