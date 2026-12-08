/**
 * Notes Editor — a small word processor for the Progress Checker.
 *
 * Notes are kept as HTML in the local ledger so formatting (and pasted photos)
 * survive a reload. Stored HTML is run through an allowlist on the way in and
 * on the way out, because it comes from localStorage and is treated as markup
 * when it is shown again.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  FileText,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Pencil,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { NotePhotoEditorModal } from './NotePhotoEditorModal';
import { fileToOptimizedDataUrl } from '../utils/noteImageEditor';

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
  'button', 'select', 'textarea', 'video', 'audio', 'link', 'meta',
]);

const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpe?g|webp|gif|bmp);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeNoteImageSrc(src: string): boolean {
  const trimmed = src.trim();
  return SAFE_DATA_IMAGE_RE.test(trimmed);
}

function parseWidthPercent(element: HTMLElement): number {
  const attr = element.getAttribute('data-width') || element.style.width || '';
  const match = attr.match(/(\d+(?:\.\d+)?)%/);
  if (match) {
    const val = Math.round(Number(match[1]));
    if (val >= 20 && val <= 100) return val;
  }
  return 100;
}

function applySafeImageStyle(img: HTMLImageElement, widthPct: number) {
  const clamped = Math.max(20, Math.min(100, Math.round(widthPct)));
  img.setAttribute('data-width', String(clamped));
  img.style.width = `${clamped}%`;
  img.style.maxWidth = '100%';
  img.style.height = 'auto';
  img.style.display = 'block';
  img.style.margin = '0.5rem 0';
  img.style.borderRadius = '0.75rem';
  img.style.cursor = 'pointer';
}

/**
 * Keep the formatting and safe pasted raster photos, discard everything else.
 * Unknown tags are unwrapped so their text survives; dangerous ones are
 * dropped with their contents. Only plain text is ever emitted for unrecognised tags.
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
    if (tag === 'img') {
      const src = element.getAttribute('src') ?? '';
      if (!isSafeNoteImageSrc(src)) return;
      const cleanImg = document.createElement('img');
      cleanImg.setAttribute('src', src.trim());
      cleanImg.setAttribute('alt', (element.getAttribute('alt') || 'Pasted note photo').slice(0, 120));
      applySafeImageStyle(cleanImg, parseWidthPercent(element));
      into.appendChild(cleanImg);
      return;
    }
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
    .replace(/<img\b[^>]*>/gi, ' [Photo] ')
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

const QUICK_WIDTHS = [35, 60, 85, 100];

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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [editingImg, setEditingImg] = useState<HTMLImageElement | null>(null);
  const [selectedWidthPct, setSelectedWidthPct] = useState<number>(100);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const computeStats = (el: HTMLDivElement | null, fallbackHtml: string) => {
    const html = el ? el.innerHTML : fallbackHtml;
    const rawText = el ? el.innerText : notePreview(fallbackHtml);
    const plain = rawText.replace(/\s+/g, ' ').trim();
    const photoCount = el
      ? el.querySelectorAll('img').length
      : (fallbackHtml.match(/<img\b/gi) ?? []).length;
    return {
      words: plain ? plain.split(/\s+/).length : 0,
      characters: plain.length,
      photos: photoCount,
      hasContent: Boolean(plain || photoCount > 0 || notePreview(html)),
    };
  };

  const [stats, setStats] = useState(() => computeStats(null, initialHtml));

  useEffect(() => {
    editorRef.current?.focus();
    setStats(computeStats(editorRef.current, initialHtml));
  }, [initialHtml]);

  const refreshStats = () => {
    setStats(computeStats(editorRef.current, initialHtml));
  };

  const selectImage = (img: HTMLImageElement | null) => {
    const container = editorRef.current;
    if (container) {
      container.querySelectorAll('img').forEach((node) => {
        node.style.outline = '';
        node.style.outlineOffset = '';
      });
    }
    if (img && container?.contains(img)) {
      img.style.outline = `2px solid ${palette.accent}`;
      img.style.outlineOffset = '2px';
      setSelectedImg(img);
      setSelectedWidthPct(parseWidthPercent(img));
    } else {
      setSelectedImg(null);
    }
  };

  const insertImageDataUrl = (dataUrl: string) => {
    const container = editorRef.current;
    if (!container || !isSafeNoteImageSrc(dataUrl)) return;

    container.focus();
    const img = document.createElement('img');
    img.src = dataUrl;
    img.alt = 'Pasted note photo';
    applySafeImageStyle(img, 100);

    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      if (container.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        range.insertNode(img);
        range.setStartAfter(img);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        container.appendChild(img);
      }
    } else {
      container.appendChild(img);
    }

    selectImage(img);
    refreshStats();
    setStatusNotice('Photo added — click it anytime to crop, rotate, or draw.');
  };

  const handleImageBlobs = async (blobs: Blob[]) => {
    for (const blob of blobs) {
      const dataUrl = await fileToOptimizedDataUrl(blob, 1400);
      if (isSafeNoteImageSrc(dataUrl)) {
        insertImageDataUrl(dataUrl);
      }
    }
  };

  const handlePaste = (event: ReactClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(event.clipboardData?.items ?? []);
    const imageBlobs = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));

    if (imageBlobs.length > 0) {
      event.preventDefault();
      void handleImageBlobs(imageBlobs);
      return;
    }

    // If clipboard contains HTML with an inline data:image or remote image, let browser paste
    // or clean after tick so counts & clickable styles stay up to date.
    window.setTimeout(() => {
      const container = editorRef.current;
      if (!container) return;
      container.querySelectorAll('img').forEach((node) => {
        if (!isSafeNoteImageSrc(node.getAttribute('src') ?? '')) {
          node.remove();
          return;
        }
        applySafeImageStyle(node, parseWidthPercent(node));
      });
      refreshStats();
    }, 0);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) return;
    event.preventDefault();
    void handleImageBlobs(files);
  };

  /* preventDefault keeps the caret selection inside the document while the
     toolbar button takes the click. */
  const apply = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    refreshStats();
  };

  const handleEditorClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target && target.tagName.toLowerCase() === 'img') {
      selectImage(target as HTMLImageElement);
    } else if (selectedImg) {
      selectImage(null);
    }
  };

  const handleEditorDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target && target.tagName.toLowerCase() === 'img') {
      const img = target as HTMLImageElement;
      selectImage(img);
      setEditingImg(img);
    }
  };

  const updateSelectedImageWidth = (pct: number) => {
    if (!selectedImg) return;
    applySafeImageStyle(selectedImg, pct);
    setSelectedWidthPct(pct);
    refreshStats();
  };

  const deleteSelectedImage = (imgToDelete: HTMLImageElement | null) => {
    if (!imgToDelete) return;
    imgToDelete.remove();
    if (selectedImg === imgToDelete) setSelectedImg(null);
    if (editingImg === imgToDelete) setEditingImg(null);
    refreshStats();
  };

  const save = () => {
    // Clear selection outline before serializing
    selectImage(null);
    const html = editorRef.current?.innerHTML ?? '';
    const sanitized = sanitizeHtml(html);
    const hasContent = Boolean(notePreview(sanitized));
    onSave(hasContent ? sanitized : '');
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
              {group.map(({ label, icon: Icon, command, value: cmdVal }) => (
                <button
                  key={label}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => apply(command, cmdVal)}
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

          <span className="w-px h-5 mx-1.5" style={{ backgroundColor: palette.border }} />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            data-testid="notes-photo-file-input"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length > 0) void handleImageBlobs(files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            data-testid="notes-insert-photo-btn"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => fileInputRef.current?.click()}
            title="Insert photo (or paste with Ctrl+V)"
            aria-label="Insert photo"
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors hover:brightness-95 border"
            style={{
              borderColor: palette.border,
              backgroundColor: palette.card,
              color: palette.text,
            }}
          >
            <ImagePlus className="w-4 h-4" style={{ color: palette.accent }} />
            <span>Insert photo</span>
          </button>
        </div>

        {/* Selected photo quick-action bar */}
        {selectedImg && (
          <div
            data-testid="notes-selected-photo-bar"
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs"
            style={{
              borderColor: palette.border,
              backgroundColor: `${palette.accent}14`,
              color: palette.text,
            }}
          >
            <span className="font-bold" style={{ color: palette.accent }}>
              Photo selected
            </span>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <span className="text-[11px] font-semibold mr-1" style={{ color: palette.muted }}>
                Size:
              </span>
              {QUICK_WIDTHS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => updateSelectedImageWidth(pct)}
                  className="px-2 py-1 rounded-md border font-mono text-[11px] font-bold cursor-pointer"
                  style={
                    selectedWidthPct === pct
                      ? {
                          borderColor: palette.accent,
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                        }
                      : {
                          borderColor: palette.border,
                          backgroundColor: palette.card,
                          color: palette.text,
                        }
                  }
                >
                  {pct}%
                </button>
              ))}

              <button
                type="button"
                data-testid="notes-edit-photo-btn"
                onClick={() => setEditingImg(selectedImg)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ml-1"
                style={{ backgroundColor: palette.accent, color: palette.accentText }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit photo</span>
              </button>

              <button
                type="button"
                data-testid="notes-delete-photo-btn"
                onClick={() => deleteSelectedImage(selectedImg)}
                aria-label="Remove selected photo"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold text-rose-400 cursor-pointer"
                style={{ borderColor: palette.border, backgroundColor: palette.card }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Notes document"
          onInput={refreshStats}
          onPaste={handlePaste}
          onDrop={handleDrop}
          onClick={handleEditorClick}
          onDoubleClick={handleEditorDoubleClick}
          dangerouslySetInnerHTML={{ __html: initialHtml }}
          className="flex-1 min-h-[46vh] overflow-y-auto px-5 py-4 text-base leading-relaxed outline-none"
          style={{ color: palette.text, caretColor: palette.accent }}
        />

        <div
          className="flex flex-wrap items-center gap-3 px-4 py-2.5 border-t"
          style={{ borderColor: palette.border }}
        >
          <span className="font-mono text-[0.8rem]" style={{ color: palette.muted }}>
            {stats.words} words · {stats.characters} characters
            {stats.photos > 0 ? ` · ${stats.photos} ${stats.photos === 1 ? 'photo' : 'photos'}` : ''}
          </span>
          <span className="text-[0.78rem] hidden sm:inline" style={{ color: palette.muted }}>
            {statusNotice || 'Paste photos (Ctrl+V) and click any photo to crop, rotate, or draw.'}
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

      {editingImg && (
        <NotePhotoEditorModal
          src={editingImg.src}
          initialWidthPercent={parseWidthPercent(editingImg)}
          palette={palette}
          onApply={({ src: nextSrc, widthPercent }) => {
            if (!isSafeNoteImageSrc(nextSrc)) return;
            editingImg.src = nextSrc;
            applySafeImageStyle(editingImg, widthPercent);
            setSelectedWidthPct(widthPercent);
            selectImage(editingImg);
            setEditingImg(null);
            refreshStats();
            setStatusNotice('Photo updated — click Save notes to keep your edits.');
          }}
          onDelete={() => deleteSelectedImage(editingImg)}
          onClose={() => setEditingImg(null)}
        />
      )}
    </div>
  );
}
