/**
 * Progress Checker — the review-centre checklist, on screen.
 *
 * Laid out as a small dashboard rather than a form, because the questions are
 * dashboard questions: which sets are behind, how much is left, and what mix of
 * easy, medium and hard is still untouched. The path down is area → problem set
 * → item, matching how a reviewee actually opens the handout.
 *
 * Text stays at labels and numbers. The screen is read between problems, so a
 * paragraph explaining a bar is a paragraph nobody reads twice.
 *
 * Colours come from the active theme, not Tailwind's slate scale, so the panel
 * still reads under the light themes. The only fixed colours are the three
 * difficulty hues, which are semantic.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { CalendarDays, Check, FileText, GripVertical, Pencil, Plus, StickyNote, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { NotesEditor, notePreview } from './NotesEditor';
import {
  DIFFICULTIES,
  REVIEW_AREAS,
  addSet,
  addTopic,
  computeOverall,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  loadProgress,
  moveSet,
  moveTopic,
  renameSet,
  renameTopic,
  resolveCurriculum,
  saveProgress,
  setAreaNote,
  setExamDate,
  setItemCount,
  setItemDifficulty,
  setProgressFor,
  setSetNote,
  setTopicDeadline,
  setsForTopic,
  toggleAnswered,
  todayKey,
  topicsForArea,
  type Difficulty,
  type ProblemSetDef,
  type ProgressStore,
  type ReviewAreaId,
} from '../data/progressChecker';

const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  easy: '#10b981',
  medium: '#f59e0b',
  hard: '#f43f5e',
};

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

type DragPayload = { kind: 'topic' | 'set'; id: string };
type NotesTarget = { kind: 'area' | 'set'; id: string };

/**
 * Press-and-hold reordering for the topic list and the set grid.
 *
 * A press becomes a drag after 160 ms, or as soon as the pointer travels far
 * enough that it cannot have been a click. While dragging, the drop target is
 * whatever sits under the pointer; the dragged element is taken out of
 * hit-testing with `pointer-events: none`, which is what keeps it from
 * reporting itself as its own target and settling the list instead of making
 * it oscillate.
 */
function useReorder(onMove: (dragged: DragPayload, over: DragPayload) => void) {
  const [pressed, setPressed] = useState<DragPayload | null>(null);
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  const startDrag = (payload: DragPayload) => (event: ReactPointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    origin.current = { x: event.clientX, y: event.clientY };
    setPressed(payload);
  };

  useEffect(() => {
    if (!pressed) return;
    const promote = () => {
      setDragging(pressed);
      setPressed(null);
    };
    const timer = window.setTimeout(promote, 160);
    const onPointerMove = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) <= 6) {
        return;
      }
      window.clearTimeout(timer);
      promote();
    };
    const cancel = () => {
      window.clearTimeout(timer);
      setPressed(null);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [pressed]);

  useEffect(() => {
    if (!dragging) return;
    const previousCursor = document.body.style.cursor;
    document.body.style.cursor = 'grabbing';

    const onPointerMove = (event: PointerEvent) => {
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const over = (under as HTMLElement | null)?.closest?.(
        `[data-drag-kind="${dragging.kind}"]`
      ) as HTMLElement | null;
      if (!over) return;
      const id = over.dataset.dragId;
      if (!id || id === dragging.id) return;
      moveRef.current(dragging, { kind: dragging.kind, id });
    };
    const stop = () => setDragging(null);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      document.body.style.cursor = previousCursor;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [dragging]);

  return { dragging, startDrag };
}

/** A name that turns into a field when clicked, and back into text on Enter. */
function InlineName({
  name,
  editing,
  onStart,
  onCommit,
  onCancel,
  className,
  style,
  inputClassName,
  inputStyle,
}: {
  name: string;
  editing: boolean;
  onStart: () => void;
  onCommit: (next: string) => void;
  onCancel: () => void;
  className?: string;
  style?: CSSProperties;
  inputClassName?: string;
  inputStyle?: CSSProperties;
}) {
  const [draft, setDraft] = useState(name);
  useEffect(() => {
    if (editing) setDraft(name);
  }, [editing, name]);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={onStart}
        title="Click to rename"
        className={`${className ?? ''} cursor-pointer text-left decoration-dotted underline-offset-4 hover:underline`}
        style={style}
      >
        {name}
      </button>
    );
  }

  return (
    <input
      autoFocus
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => onCommit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onCommit(draft);
        if (event.key === 'Escape') onCancel();
      }}
      aria-label="Name"
      className={inputClassName}
      style={inputStyle}
    />
  );
}

interface Palette {
  text: string;
  muted: string;
  card: string;
  subtle: string;
  border: string;
  accent: string;
  accentText: string;
  track: string;
}

/** A ring chart. Hand-rolled: one SVG and no dependency for three arcs. */
function Donut({
  segments,
  size = 136,
  thickness = 13,
  track,
  children,
}: {
  segments: { value: number; color: string }[];
  size?: number;
  thickness?: number;
  track: string;
  children?: ReactNode;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  let offset = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={thickness}
        />
        {total > 0 &&
          segments.map((segment, i) => {
            const length = (segment.value / total) * circumference;
            // A zero-length arc still renders a dot with round caps, so skip it.
            if (length <= 0) return null;
            const element = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
              />
            );
            offset += length;
            return element;
          })}
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  );
}

function Bar({
  percent,
  color,
  track,
  height = 6,
}: {
  percent: number;
  color: string;
  track: string;
  height?: number;
}) {
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ backgroundColor: track, height }}>
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }}
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  palette,
  alert,
}: {
  label: string;
  value: string;
  sub: string;
  palette: Palette;
  alert?: boolean;
}) {
  return (
    <div
      data-themed-card="true"
      className="rounded-2xl border px-4 py-3.5"
      style={{
        backgroundColor: palette.card,
        borderColor: alert ? 'rgba(244,63,94,0.45)' : palette.border,
      }}
    >
      <p className="text-[0.8rem] uppercase tracking-wider font-semibold" style={{ color: palette.muted }}>
        {label}
      </p>
      <p
        className="font-tech-mono tabular-nums text-3xl font-bold leading-tight mt-0.5"
        style={{ color: palette.text }}
      >
        {value}
      </p>
      <p className="text-[0.8rem] mt-0.5" style={{ color: alert ? '#f43f5e' : palette.muted }}>
        {sub}
      </p>
    </div>
  );
}

/**
 * Days until the board exam, and what that date asks of the remaining items.
 *
 * The countdown is the only number here with a hard deadline behind it, so it
 * sits above the area content rather than inside it — it applies to the whole
 * handout, not to whichever area happens to be open.
 */
function ExamCountdown({
  store,
  overall,
  palette,
  onChange,
}: {
  store: ProgressStore;
  overall: { remaining: number };
  palette: Palette;
  onChange: (next: ProgressStore) => void;
}) {
  const days = daysUntil(store.examDate);
  const hasDate = Boolean(store.examDate);

  // Under a month is a different feeling from under two, and the colour is the
  // cheapest way to say so without adding a sentence.
  const tone = days === null ? palette.accent : days < 0 ? palette.muted : days <= 30 ? '#f43f5e' : days <= 60 ? '#f59e0b' : '#10b981';

  const neededPerDay =
    days !== null && days > 0 && overall.remaining > 0 ? Math.ceil(overall.remaining / days) : null;

  const bigNumber = days === null ? '—' : days >= 0 ? `${days}` : `${Math.abs(days)}`;
  const caption =
    days === null
      ? 'set a date'
      : days > 0
      ? days === 1
        ? 'day to go'
        : 'days to go'
      : days === 0
      ? 'exam day'
      : 'days since exam';

  const prettyDate = (() => {
    if (!store.examDate) return '';
    const [y, m, d] = store.examDate.split('-').map(Number);
    if (!y || !m || !d) return '';
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  })();

  return (
    <div
      data-themed-card="true"
      className="rounded-2xl border px-4 py-3.5 flex flex-wrap items-center gap-4"
      style={{ backgroundColor: palette.card, borderColor: palette.border }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${tone}22`, color: tone }}
        >
          <CalendarDays className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <p
            className="text-[0.8rem] uppercase tracking-wider font-semibold"
            style={{ color: palette.muted }}
          >
            Board exam
          </p>
          <p className="flex items-baseline gap-2">
            <span
              className="font-tech-mono tabular-nums text-3xl font-bold leading-none"
              style={{ color: hasDate ? tone : palette.muted }}
            >
              {bigNumber}
            </span>
            <span className="text-sm font-semibold" style={{ color: palette.muted }}>
              {caption}
            </span>
          </p>
        </div>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-3">
        {hasDate && (
          <div className="text-right">
            <p className="text-sm font-semibold" style={{ color: palette.text }}>
              {prettyDate}
            </p>
            {neededPerDay !== null && (
              <p className="text-[0.8rem]" style={{ color: palette.muted }}>
                {neededPerDay}/day clears all {overall.remaining}
              </p>
            )}
          </div>
        )}
        <input
          type="date"
          value={store.examDate ?? ''}
          onChange={(e) => onChange(setExamDate(store, e.target.value || null))}
          className="px-2 py-1.5 rounded-lg border font-mono text-sm"
          style={{
            borderColor: palette.border,
            backgroundColor: palette.subtle,
            color: palette.text,
          }}
          aria-label="Board exam date"
        />
      </div>
    </div>
  );
}

/**
 * One problem set, as a KPI card: icon tab, name, count, bar, difficulty dots.
 *
 * Renaming swaps the card for a div instead of nesting an input inside the
 * button — a field inside a button is invalid, and its clicks would open the
 * set underneath. The grip and pencil sit outside the button for the same
 * reason, and stay faintly visible so they can be found on a touch screen.
 */
function SetCard({
  def,
  store,
  palette,
  onOpen,
  editing,
  onStartRename,
  onCommitName,
  onCancelRename,
  dragHandle,
  dragging,
}: {
  def: ProblemSetDef;
  store: ProgressStore;
  palette: Palette;
  onOpen: () => void;
  editing: boolean;
  onStartRename: () => void;
  onCommitName: (next: string) => void;
  onCancelRename: () => void;
  dragHandle: (event: ReactPointerEvent) => void;
  dragging: boolean;
}) {
  const stats = computeSetStats(def, store);
  const done = stats.total > 0 && stats.remaining === 0;
  const [draft, setDraft] = useState(def.label);

  useEffect(() => {
    if (editing) setDraft(def.label);
  }, [editing, def.label]);

  const shellClass = `w-full text-left rounded-2xl border overflow-hidden transition-all ${
    editing ? '' : 'hover:-translate-y-0.5 cursor-pointer'
  }`;
  const shellStyle = {
    backgroundColor: palette.card,
    borderColor: done ? 'rgba(16,185,129,0.5)' : palette.border,
  };

  const content = (
    <>
      <div className="flex items-center justify-center py-2" style={{ backgroundColor: `${palette.accent}1f` }}>
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${palette.accent}33`, color: palette.accent }}
        >
          {done ? <Check className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
        </span>
      </div>

      <div className="px-3.5 pb-3.5 pt-2.5">
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => onCommitName(draft)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onCommitName(draft);
              if (event.key === 'Escape') onCancelRename();
            }}
            aria-label="Problem set name"
            className="w-full rounded-lg border px-2 py-1 text-base font-bold"
            style={{ borderColor: palette.accent, backgroundColor: palette.subtle, color: palette.text }}
          />
        ) : (
          <p className="text-base font-bold truncate" style={{ color: palette.text }}>
            {def.label}
          </p>
        )}

        <p
          className="font-tech-mono tabular-nums text-2xl font-bold leading-tight mt-2"
          style={{ color: palette.text }}
        >
          {stats.answered}
          <span className="text-[0.8rem] font-semibold" style={{ color: palette.muted }}>
            /{stats.total}
          </span>
        </p>

        <div className="mt-1.5">
          <Bar
            percent={stats.percent}
            color={done ? '#10b981' : palette.accent}
            track={palette.track}
            height={5}
          />
        </div>

        <div className="flex items-center gap-2 mt-1.5">
          {DIFFICULTIES.map((level) => (
            <span key={level} className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[level] }} />
              <span className="font-tech-mono tabular-nums text-[0.7rem]" style={{ color: palette.muted }}>
                {stats.difficulties[level]}
              </span>
            </span>
          ))}
          <span className="ml-auto flex items-center gap-1">
            {store.setNotes?.[def.id] && (
              <StickyNote className="w-3 h-3" style={{ color: palette.accent }} aria-hidden />
            )}
            <span className="font-tech-mono tabular-nums text-[0.7rem]" style={{ color: palette.muted }}>
              {stats.total === 0 ? 'set items' : `${stats.percent}%`}
            </span>
          </span>
        </div>
      </div>
    </>
  );

  return (
    <div
      data-drag-kind="set"
      data-drag-id={def.id}
      className="relative group"
      style={dragging ? { pointerEvents: 'none', opacity: 0.7 } : undefined}
    >
      {editing ? (
        <div className={shellClass} style={shellStyle}>
          {content}
        </div>
      ) : (
        <button type="button" data-themed-card="true" onClick={onOpen} className={shellClass} style={shellStyle}>
          {content}
        </button>
      )}

      <button
        type="button"
        onPointerDown={dragHandle}
        aria-label={`Reorder ${def.label}`}
        title="Hold and drag to reorder"
        className="absolute top-1.5 left-1.5 z-10 p-1 rounded-md opacity-40 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        style={{ color: palette.accent, backgroundColor: `${palette.accent}26`, touchAction: 'none' }}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {!editing && (
        <button
          type="button"
          onClick={onStartRename}
          aria-label={`Rename ${def.label}`}
          title="Rename"
          className="absolute top-1.5 right-1.5 z-10 p-1 rounded-md opacity-40 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          style={{ color: palette.accent, backgroundColor: `${palette.accent}26` }}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/** The item table inside a set — one row per printed item. */
function SetDetail({
  def,
  store,
  palette,
  onClose,
  onChange,
  onOpenNotes,
}: {
  def: ProblemSetDef;
  store: ProgressStore;
  palette: Palette;
  onClose: () => void;
  onChange: (next: ProgressStore) => void;
  onOpenNotes: () => void;
}) {
  const set = setProgressFor(store, def);
  const stats = computeSetStats(def, store);
  const note = store.setNotes?.[def.id] ?? '';
  const preview = notePreview(note);
  const items = Array.from({ length: set.itemCount }, (_, i) => i + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border my-4"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 px-4 py-3 border-b"
          style={{ borderColor: palette.border }}
        >
          <div className="min-w-0">
            <p className="text-base font-bold truncate" style={{ color: palette.text }}>
              {def.label}
            </p>
            <p className="font-mono text-[0.8rem]" style={{ color: palette.muted }}>
              {stats.answered}/{stats.total} answered · {stats.percent}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer shrink-0"
            style={{ color: palette.muted }}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[0.8rem]" style={{ color: palette.muted }}>
              Items
            </label>
            <input
              type="number"
              min={0}
              max={500}
              value={set.itemCount}
              onChange={(e) => onChange(setItemCount(store, def, Number(e.target.value)))}
              className="w-16 px-2 py-1 rounded-lg border font-mono tabular-nums text-[0.8rem] text-center"
              style={{ borderColor: palette.border, backgroundColor: palette.subtle, color: palette.text }}
            />
            <div className="flex items-center gap-2 ml-auto">
              {DIFFICULTIES.map((level) => (
                <span
                  key={level}
                  className="flex items-center gap-1 text-[0.8rem]"
                  style={{ color: palette.muted }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[level] }} />
                  {stats.difficulties[level]}
                </span>
              ))}
            </div>
          </div>

          <Bar percent={stats.percent} color={palette.accent} track={palette.track} height={7} />

          <div
            className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
            style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold" style={{ color: palette.text }}>
                Notes
              </p>
              <p className="text-[0.8rem] truncate" style={{ color: palette.muted }}>
                {preview || 'No notes yet — open the document to write.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNotes}
              className="px-3 py-1.5 rounded-lg border text-sm font-bold cursor-pointer shrink-0"
              style={{ borderColor: palette.border, color: palette.accent }}
            >
              Open notes
            </button>
          </div>

          {items.length === 0 ? (
            <div
              className="rounded-xl border border-dashed px-4 py-8 text-center"
              style={{ borderColor: palette.border }}
            >
              <p className="text-sm font-bold" style={{ color: palette.text }}>
                No items yet
              </p>
              <p className="text-[0.8rem] mt-1" style={{ color: palette.muted }}>
                Set how many items this set has above — the list appears as soon as you do.
              </p>
            </div>
          ) : (
          <div className="max-h-[52vh] overflow-y-auto rounded-xl border" style={{ borderColor: palette.border }}>
            <table className="w-full text-sm">
              <thead
                className="sticky top-0"
                style={{ backgroundColor: palette.accent, color: palette.accentText }}
              >
                <tr>
                  <th className="text-left px-3 py-2 font-bold w-16">Item</th>
                  <th className="text-left px-3 py-2 font-bold">Difficulty</th>
                  <th className="text-right px-3 py-2 font-bold w-24">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const answered = set.answered.includes(item);
                  const level = set.difficulty[item];
                  return (
                    <tr
                      key={item}
                      style={{
                        backgroundColor: index % 2 === 0 ? 'transparent' : `${palette.border}55`,
                        borderTop: `1px solid ${palette.border}`,
                      }}
                    >
                      <td className="px-3 py-1.5 font-mono tabular-nums" style={{ color: palette.muted }}>
                        {String(item).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-1">
                          {DIFFICULTIES.map((option) => {
                            const active = level === option;
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() =>
                                  onChange(setItemDifficulty(store, def, item, active ? null : option))
                                }
                                title={DIFFICULTY_LABEL[option]}
                                className="w-4 h-4 rounded-full border transition-all cursor-pointer"
                                style={{
                                  borderColor: DIFFICULTY_COLOR[option],
                                  backgroundColor: active ? DIFFICULTY_COLOR[option] : 'transparent',
                                  opacity: level && !active ? 0.3 : 1,
                                }}
                              />
                            );
                          })}
                          {level && (
                            <span
                              className="ml-1 text-[0.7rem] font-semibold"
                              style={{ color: DIFFICULTY_COLOR[level] }}
                            >
                              {DIFFICULTY_LABEL[level]}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => onChange(toggleAnswered(store, def, item))}
                          className="px-2 py-0.5 rounded-md text-[0.8rem] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: answered ? 'rgba(16,185,129,0.16)' : `${palette.border}88`,
                            color: answered ? '#10b981' : palette.muted,
                          }}
                        >
                          {answered ? 'Done' : 'Open'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...store,
                  sets: {
                    ...store.sets,
                    [def.id]: { itemCount: set.itemCount, answered: [], difficulty: {} },
                  },
                })
              }
              className="text-[0.8rem] underline cursor-pointer"
              style={{ color: palette.muted }}
            >
              clear this set
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...store,
                  sets: {
                    ...store.sets,
                    [def.id]: {
                      itemCount: set.itemCount,
                      answered: items,
                      difficulty: set.difficulty,
                    },
                  },
                })
              }
              className="text-[0.8rem] underline cursor-pointer"
              style={{ color: palette.muted }}
            >
              mark all done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProgressChecker() {
  const { themeConfig } = useTheme();
  const { user, profile, isAdmin } = useAuth();
  const ownerId = profile?.uid || user?.uid || null;

  const [store, setStore] = useState<ProgressStore>(() => loadProgress(ownerId));
  const [area, setArea] = useState<ReviewAreaId | 'all'>('all');
  const [openSetId, setOpenSetId] = useState<string | null>(null);
  const [editing, setEditing] = useState<DragPayload | null>(null);
  const [notesTarget, setNotesTarget] = useState<NotesTarget | null>(null);

  /*
   * Load on identity change, save on every other change. Without the guard the
   * save effect fires on the same render the identity changed and writes the
   * previous visitor's ledger into the newly signed-in account.
   */
  const loadedFor = useRef<string | null>(ownerId);
  useEffect(() => {
    if (loadedFor.current !== ownerId) {
      loadedFor.current = ownerId;
      setStore(loadProgress(ownerId));
      return;
    }
    saveProgress(ownerId, store);
  }, [ownerId, store]);

  const palette: Palette = {
    text: themeConfig.textPrimary,
    muted: themeConfig.textMuted,
    card: themeConfig.bgCard,
    subtle: themeConfig.bgCardSubtle,
    border: themeConfig.border,
    accent: themeConfig.accent,
    accentText: themeConfig.accentText,
    track: themeConfig.border,
  };

  /*
   * The list in force: the administrator's own, untouched, unless they edit it;
   * everyone else's seed of one Topic per area. Derived every render rather
   * than stored, so a reviewee who never edits anything writes nothing down.
   */
  const curriculum = useMemo(() => resolveCurriculum(store, isAdmin), [store, isAdmin]);

  const statsFor = (topicId: string) => computeTopicStats(topicId, store, undefined, curriculum.sets);
  const overall = useMemo(
    () =>
      computeOverall(
        store,
        curriculum.topics.map((t) => t.id),
        undefined,
        curriculum.sets
      ),
    [store, curriculum]
  );
  const today = todayKey();
  const plannedCount = curriculum.topics.filter((t) => Boolean(store.topicDeadlines[t.id])).length;
  const openDef = openSetId ? curriculum.sets.find((d) => d.id === openSetId) ?? null : null;

  const { dragging, startDrag } = useReorder((dragged, over) => {
    setStore((prev) => {
      const current = resolveCurriculum(prev, isAdmin);
      return dragged.kind === 'topic'
        ? moveTopic(prev, current, dragged.id, over.id)
        : moveSet(prev, current, dragged.id, over.id);
    });
  });

  const commitName = (kind: DragPayload['kind'], id: string, name: string) => {
    setStore((prev) => {
      const current = resolveCurriculum(prev, isAdmin);
      return kind === 'topic'
        ? renameTopic(prev, current, id, name)
        : renameSet(prev, current, id, name);
    });
    setEditing(null);
  };

  const handleAddTopic = (areaId: ReviewAreaId) => {
    const { store: next, topic } = addTopic(store, curriculum, areaId);
    setStore(next);
    setEditing({ kind: 'topic', id: topic.id });
  };

  const handleAddSet = (topicId: string) => {
    const { store: next, set } = addSet(store, curriculum, topicId);
    setStore(next);
    setEditing({ kind: 'set', id: set.id });
  };

  const saveNote = (html: string) => {
    if (!notesTarget) return;
    setStore((prev) =>
      notesTarget.kind === 'area'
        ? setAreaNote(prev, notesTarget.id as ReviewAreaId, html)
        : setSetNote(prev, notesTarget.id, html)
    );
    setNotesTarget(null);
  };

  const openSetNotes = (setId: string) => {
    setOpenSetId(null);
    setNotesTarget({ kind: 'set', id: setId });
  };

  const activeNote = notesTarget
    ? notesTarget.kind === 'area'
      ? {
          title: `Notes — ${notesTarget.id}`,
          subtitle: 'Area notes · saved on this device',
          value: store.areaNotes?.[notesTarget.id] ?? '',
        }
      : {
          title: `Notes — ${curriculum.sets.find((s) => s.id === notesTarget.id)?.label ?? 'Probset'}`,
          subtitle: 'Problem set notes · saved on this device',
          value: store.setNotes?.[notesTarget.id] ?? '',
        }
    : null;

  return (
    <div className="w-full max-w-[1800px] mx-auto pb-16 space-y-5">
      {/* Title + area switch */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-arnie text-3xl font-bold" style={{ color: palette.text }}>
            Progress Checker
          </h1>
          <p className="text-sm mt-0.5" style={{ color: palette.muted }}>
            {overall.answered}/{overall.totalItems} items · {overall.percent}% complete
          </p>
        </div>

        {/* The one number a reviewee actually plans their evening around. */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-3.5 py-2"
          style={{
            borderColor: `${palette.accent}80`,
            backgroundColor: `${palette.accent}14`,
          }}
        >
          <CalendarDays className="w-4 h-4 shrink-0" style={{ color: palette.accent }} aria-hidden />
          <span className="text-sm font-semibold whitespace-nowrap" style={{ color: palette.muted }}>
            Total probs per day
          </span>
          <span
            className="font-tech-mono tabular-nums text-2xl font-bold leading-none"
            style={{ color: palette.accent }}
            aria-label={`${overall.dueToday} problems per day across all topics`}
          >
            {overall.dueToday}
          </span>
          <span className="text-sm whitespace-nowrap" style={{ color: palette.muted }}>
            {plannedCount} topic{plannedCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-xl border p-1" style={{ borderColor: palette.border }}>
          {(['all', ...REVIEW_AREAS.map((a) => a.id)] as const).map((id) => {
            const active = area === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setArea(id)}
                className="px-3.5 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? palette.accent : 'transparent',
                  color: active ? palette.accentText : palette.muted,
                }}
              >
                {id === 'all' ? 'All areas' : id}
              </button>
            );
          })}
        </div>
      </div>

      <ExamCountdown store={store} overall={overall} palette={palette} onChange={setStore} />

      {area === 'all' ? (
        /* Overview: one card per area, each a donut and a count. */
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REVIEW_AREAS.map((a) => {
            const ids = curriculum.topics.filter((t) => t.area === a.id).map((t) => t.id);
            const stats = computeOverall(store, ids, undefined, curriculum.sets);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setArea(a.id)}
                data-themed-card="true"
                className="rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 cursor-pointer"
                style={{ backgroundColor: palette.card, borderColor: palette.border }}
              >
                <p className="text-[0.8rem] font-bold leading-snug" style={{ color: palette.text }}>
                  {a.name}
                </p>
                <p
                  className="font-mono text-[0.7rem] uppercase tracking-wider mt-0.5"
                  style={{ color: palette.muted }}
                >
                  {a.short} · {ids.length} topics
                </p>
                <div className="flex items-center justify-between gap-4 mt-3">
                  <Donut
                    segments={[
                      { value: stats.answered, color: palette.accent },
                      { value: stats.remaining, color: 'transparent' },
                    ]}
                    size={104}
                    thickness={12}
                    track={palette.track}
                  >
                    <span
                      className="font-tech-mono tabular-nums text-lg font-bold"
                      style={{ color: palette.text }}
                    >
                      {stats.percent}%
                    </span>
                  </Donut>
                  <div className="space-y-1 text-right">
                    <p className="font-tech-mono tabular-nums text-sm" style={{ color: palette.text }}>
                      {stats.answered}/{stats.totalItems}
                    </p>
                    <p className="text-[0.8rem]" style={{ color: palette.muted }}>
                      {stats.remaining} left
                    </p>
                    {stats.topicsOverdue > 0 && (
                      <p className="text-[0.8rem] font-semibold" style={{ color: '#f43f5e' }}>
                        {stats.topicsOverdue} overdue
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          {/* KPI row — full width, the shape of the reference dashboard. */}
          {(() => {
            const ids = topicsForArea(area, curriculum.topics).map((t) => t.id);
            const stats = computeOverall(store, ids, undefined, curriculum.sets);
            const flagged =
              stats.difficulties.easy + stats.difficulties.medium + stats.difficulties.hard;
            const topicStats = topicsForArea(area, curriculum.topics).map((t) => statsFor(t.id));
            const planned = topicStats.filter((t) => t.deadline);
            const onTrack = planned.filter((t) => !t.isOverdue && (t.paceDelta ?? 0) >= 0).length;
            const behind = planned.length - onTrack;
            const unplanned = topicStats.length - planned.length;

            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Kpi
                    label="Answered"
                    value={`${stats.answered}`}
                    sub={`of ${stats.totalItems} items`}
                    palette={palette}
                  />
                  <Kpi label="Remaining" value={`${stats.remaining}`} sub="items left" palette={palette} />
                  <Kpi
                    label="Due today"
                    value={`${stats.dueToday}`}
                    sub={stats.topicsOverdue > 0 ? `${stats.topicsOverdue} overdue` : 'to stay on plan'}
                    palette={palette}
                    alert={stats.topicsOverdue > 0}
                  />
                  <Kpi
                    label="Flagged"
                    value={`${flagged}`}
                    sub={`${stats.difficulties.easy}E · ${stats.difficulties.medium}M · ${stats.difficulties.hard}H`}
                    palette={palette}
                  />
                </div>

                {/* Charts row */}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <div
                    data-themed-card="true"
                    className="rounded-2xl border p-4 flex items-center gap-5"
                    style={{ backgroundColor: palette.card, borderColor: palette.border }}
                  >
                    <Donut
                      segments={[
                        { value: stats.answered, color: palette.accent },
                        { value: stats.remaining, color: 'transparent' },
                      ]}
                      track={palette.track}
                    >
                      <span
                        className="font-tech-mono tabular-nums text-3xl font-bold"
                        style={{ color: palette.text }}
                      >
                        {stats.percent}%
                      </span>
                      <span className="text-[0.8rem]" style={{ color: palette.muted }}>
                        done
                      </span>
                    </Donut>
                    <div className="min-w-0">
                      <p className="text-sm font-bold" style={{ color: palette.text }}>
                        Area progress
                      </p>
                      <p
                        className="font-tech-mono tabular-nums text-[0.8rem] mt-1"
                        style={{ color: palette.muted }}
                      >
                        {stats.answered} answered · {stats.remaining} left
                      </p>
                      <p
                        className="font-tech-mono tabular-nums text-[0.8rem]"
                        style={{ color: palette.muted }}
                      >
                        {stats.topicsComplete}/{stats.topicsTotal} topics finished
                      </p>
                    </div>
                  </div>

                  <div
                    data-themed-card="true"
                    className="rounded-2xl border p-4 flex items-center gap-5"
                    style={{ backgroundColor: palette.card, borderColor: palette.border }}
                  >
                    <Donut
                      segments={DIFFICULTIES.map((level) => ({
                        value: stats.difficulties[level],
                        color: DIFFICULTY_COLOR[level],
                      }))}
                      track={palette.track}
                    >
                      <span
                        className="font-tech-mono tabular-nums text-3xl font-bold"
                        style={{ color: palette.text }}
                      >
                        {flagged}
                      </span>
                      <span className="text-[0.8rem]" style={{ color: palette.muted }}>
                        flagged
                      </span>
                    </Donut>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-bold" style={{ color: palette.text }}>
                        Difficulty
                      </p>
                      {DIFFICULTIES.map((level) => {
                        const share =
                          flagged > 0 ? Math.round((stats.difficulties[level] / flagged) * 100) : 0;
                        return (
                          <div key={level} className="flex items-center gap-2">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: DIFFICULTY_COLOR[level] }}
                            />
                            <span className="text-[0.8rem] w-14" style={{ color: palette.muted }}>
                              {DIFFICULTY_LABEL[level]}
                            </span>
                            <div className="flex-1">
                              <Bar
                                percent={share}
                                color={DIFFICULTY_COLOR[level]}
                                track={palette.track}
                                height={5}
                              />
                            </div>
                            <span
                              className="font-tech-mono tabular-nums text-[0.8rem] w-8 text-right"
                              style={{ color: palette.muted }}
                            >
                              {share}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pace: only topics that carry a deadline can be judged. */}
                  <div
                    data-themed-card="true"
                    className="rounded-2xl border p-4 flex items-center gap-5 sm:col-span-2 xl:col-span-1"
                    style={{ backgroundColor: palette.card, borderColor: palette.border }}
                  >
                    <Donut
                      segments={[
                        { value: onTrack, color: '#10b981' },
                        { value: behind, color: '#f43f5e' },
                      ]}
                      track={palette.track}
                    >
                      <span
                        className="font-tech-mono tabular-nums text-3xl font-bold"
                        style={{ color: palette.text }}
                      >
                        {planned.length}
                      </span>
                      <span className="text-[0.8rem]" style={{ color: palette.muted }}>
                        planned
                      </span>
                    </Donut>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-sm font-bold" style={{ color: palette.text }}>
                        Pace
                      </p>
                      {planned.length === 0 ? (
                        <p className="text-[0.8rem]" style={{ color: palette.muted }}>
                          No deadlines set
                        </p>
                      ) : (
                        <>
                          <p className="flex items-center gap-1.5 text-[0.8rem]" style={{ color: palette.muted }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#10b981' }} />
                            On track
                            <span className="ml-auto font-tech-mono tabular-nums" style={{ color: palette.text }}>
                              {onTrack}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5 text-[0.8rem]" style={{ color: palette.muted }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#f43f5e' }} />
                            Behind
                            <span className="ml-auto font-tech-mono tabular-nums" style={{ color: palette.text }}>
                              {behind}
                            </span>
                          </p>
                        </>
                      )}
                      <p className="flex items-center gap-1.5 text-[0.8rem]" style={{ color: palette.muted }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: palette.track }} />
                        No deadline
                        <span className="ml-auto font-tech-mono tabular-nums" style={{ color: palette.text }}>
                          {unplanned}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </>
            );
          })()}

          {/* Area note — one per area, opened in its own document window. */}
          <div
            data-themed-card="true"
            className="rounded-2xl border p-4"
            style={{ backgroundColor: palette.card, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: palette.text }}>
                  Notes
                </p>
                <p className="text-[0.8rem] truncate" style={{ color: palette.muted }}>
                  {notePreview(store.areaNotes?.[area] ?? '') ||
                    'Weak topics, review-centre schedule, anything worth remembering about this area.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotesTarget({ kind: 'area', id: area })}
                className="px-3 py-1.5 rounded-lg border text-sm font-bold cursor-pointer shrink-0"
                style={{ borderColor: palette.border, color: palette.accent }}
              >
                Open notes
              </button>
            </div>
          </div>

          {/* Topics, each with its problem sets as cards */}
          <div className="space-y-4">
            {topicsForArea(area, curriculum.topics).map((topic) => {
              const stats = statsFor(topic.id);
              const behind = stats.paceDelta !== null && stats.paceDelta < 0;
              const topicDragging = dragging?.kind === 'topic' && dragging.id === topic.id;
              return (
                <div
                  key={topic.id}
                  data-drag-kind="topic"
                  data-drag-id={topic.id}
                  className="relative group/topic rounded-2xl"
                  style={topicDragging ? { pointerEvents: 'none', opacity: 0.7 } : undefined}
                >
                  <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
                    <button
                      type="button"
                      onPointerDown={startDrag({ kind: 'topic', id: topic.id })}
                      aria-label={`Reorder ${topic.name}`}
                      title="Hold and drag to reorder"
                      className="p-1 rounded-md opacity-40 group-hover/topic:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                      style={{ color: palette.muted, touchAction: 'none' }}
                    >
                      <GripVertical className="w-4 h-4" />
                    </button>

                    <InlineName
                      name={topic.name}
                      editing={editing?.kind === 'topic' && editing.id === topic.id}
                      onStart={() => setEditing({ kind: 'topic', id: topic.id })}
                      onCommit={(next) => commitName('topic', topic.id, next)}
                      onCancel={() => setEditing(null)}
                      className="text-lg font-bold"
                      style={{ color: palette.text }}
                      inputClassName="w-56 rounded-lg border px-2 py-1 text-lg font-bold"
                      inputStyle={{
                        borderColor: palette.accent,
                        backgroundColor: palette.subtle,
                        color: palette.text,
                      }}
                    />
                    <span
                      className="font-tech-mono tabular-nums text-base"
                      style={{ color: palette.muted }}
                    >
                      {stats.answered}/{stats.totalItems}
                    </span>
                    {stats.isComplete && (
                      <span
                        className="text-[0.7rem] font-bold px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'rgba(16,185,129,0.15)', color: '#10b981' }}
                      >
                        DONE
                      </span>
                    )}
                    {stats.isOverdue && (
                      <span
                        className="text-[0.7rem] font-bold px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'rgba(244,63,94,0.15)', color: '#f43f5e' }}
                      >
                        OVERDUE
                      </span>
                    )}

                    {/* Fixed widths, not content widths: "12d" and "today" are
                        different lengths, and sizing to content would slide the
                        date input left and right from one topic to the next.
                        A fixed column keeps every row's date on one line. */}
                    {/* One line, vertically centred on the input. The days and
                        per-day used to stack in a narrow column, which made them
                        read as a superscript hanging off the date field. Fixed
                        widths keep every topic's date on the same vertical line. */}
                    <div className="flex items-center gap-2.5 ml-auto shrink-0">
                      <input
                        type="date"
                        value={stats.deadline ?? ''}
                        min={today}
                        onChange={(e) => setStore(setTopicDeadline(store, topic.id, e.target.value || null))}
                        className="w-[11.5rem] px-3 py-2 rounded-lg border text-base font-mono"
                        style={{
                          borderColor: palette.border,
                          backgroundColor: palette.subtle,
                          color: palette.text,
                        }}
                        aria-label={`Deadline for ${topic.name}`}
                      />
                      <span className="w-44 flex items-center justify-end gap-2 whitespace-nowrap">
                        {stats.deadline ? (
                          <>
                            <span
                              className="font-tech-mono tabular-nums text-base font-bold"
                              style={{ color: stats.isOverdue ? '#f43f5e' : palette.text }}
                            >
                              {stats.daysLeft !== null && stats.daysLeft > 0
                                ? `${stats.daysLeft}d`
                                : stats.daysLeft === 0
                                ? 'today'
                                : `${Math.abs(stats.daysLeft ?? 0)}d late`}
                            </span>
                            <span
                              className="inline-flex items-baseline gap-0.5 rounded-lg px-2.5 py-1 font-tech-mono tabular-nums font-bold"
                              style={{
                                backgroundColor: behind
                                  ? 'rgba(244,63,94,0.14)'
                                  : `${palette.accent}26`,
                                color: behind ? '#f43f5e' : palette.accent,
                              }}
                              title="Suggested problems per day"
                            >
                              <span className="text-2xl leading-none">
                                {stats.perDay === 0 ? 'done' : stats.perDay}
                              </span>
                              {stats.perDay !== 0 && (
                                <span className="text-[0.8rem]">/day</span>
                              )}
                            </span>
                          </>
                        ) : null}
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                    {setsForTopic(topic.id, curriculum.sets).map((def) => (
                      <SetCard
                        key={def.id}
                        def={def}
                        store={store}
                        palette={palette}
                        onOpen={() => setOpenSetId(def.id)}
                        editing={editing?.kind === 'set' && editing.id === def.id}
                        onStartRename={() => setEditing({ kind: 'set', id: def.id })}
                        onCommitName={(next) => commitName('set', def.id, next)}
                        onCancelRename={() => setEditing(null)}
                        dragHandle={startDrag({ kind: 'set', id: def.id })}
                        dragging={dragging?.kind === 'set' && dragging.id === def.id}
                      />
                    ))}

                    <button
                      type="button"
                      onClick={() => handleAddSet(topic.id)}
                      className="rounded-2xl border border-dashed flex flex-col items-center justify-center gap-1.5 min-h-[8.5rem] text-sm font-bold cursor-pointer transition-colors"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      <Plus className="w-5 h-5" />
                      Add set
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => handleAddTopic(area)}
              className="w-full rounded-xl border border-dashed py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              <Plus className="w-4 h-4" />
              Add topic
            </button>
          </div>
        </>
      )}

      <p className="text-[0.8rem] text-center" style={{ color: palette.muted }}>
        Saved on this device{ownerId ? ' to your account' : ''}. Days left count from today to the
        deadline you set.
      </p>

      {openDef && (
        <SetDetail
          def={openDef}
          store={store}
          palette={palette}
          onClose={() => setOpenSetId(null)}
          onChange={setStore}
          onOpenNotes={() => openSetNotes(openDef.id)}
        />
      )}

      {notesTarget && activeNote && (
        <NotesEditor
          key={`${notesTarget.kind}-${notesTarget.id}`}
          title={activeNote.title}
          subtitle={activeNote.subtitle}
          value={activeNote.value}
          palette={palette}
          onSave={saveNote}
          onClose={() => setNotesTarget(null)}
        />
      )}
    </div>
  );
}
