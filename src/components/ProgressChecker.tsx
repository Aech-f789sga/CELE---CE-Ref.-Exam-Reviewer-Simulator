/**
 * Progress Checker — minimal review-centre checklist, daily pace tracker,
 * and solved-vs-target daily trend analytics.
 *
 * Area color coding:
 *   - MSTC: light yellow
 *   - HPGE: light blue
 *   - PSAD: light green
 *
 * All surfaces adapt dynamically to the active light or dark theme via `useTheme()`.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  CalendarDays,
  Check,
  FileText,
  GripVertical,
  Pencil,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { NotesEditor, notePreview } from './NotesEditor';
import {
  DIFFICULTIES,
  REVIEW_AREAS,
  addSet,
  addTopic,
  clearSetProgress,
  computeOverall,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  loadProgress,
  markAllSetAnswered,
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
  type ReviewTopic,
  type TopicStats,
} from '../data/progressChecker';
import {
  AREA_ACCENTS,
  classifyTopicStatus,
  computeDailyTrend,
} from '../data/progressDashboard';
import {
  DailyTrendChartCard,
  DualToneBar,
  type ProgressPalette,
} from './progress/ProgressCharts';

const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  easy: '#16a34a',
  medium: '#eab308',
  hard: '#f43f5e',
};

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

type DragPayload = { kind: 'topic' | 'set'; id: string };
type NotesTarget = { kind: 'area' | 'set'; id: string };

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

function SetCard({
  def,
  areaId,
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
  areaId: ReviewAreaId;
  store: ProgressStore;
  palette: ProgressPalette;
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
  const accent = AREA_ACCENTS[areaId];
  const barColor = palette.isDark ? accent.barDark : accent.barLight;
  const [draft, setDraft] = useState(def.label);

  useEffect(() => {
    if (editing) setDraft(def.label);
  }, [editing, def.label]);

  const shellClass = `w-full text-left rounded-2xl border overflow-hidden transition-all ${
    editing ? '' : 'hover:-translate-y-0.5 cursor-pointer'
  }`;
  const shellStyle = {
    backgroundColor: palette.card,
    borderColor: done ? '#16a34a' : palette.border,
  };

  const content = (
    <>
      <div
        className="flex items-center justify-center py-2"
        style={{ backgroundColor: accent.bg, color: accent.ink }}
      >
        <span
          className="w-7 h-7 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.5)' }}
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

        <div className="flex items-baseline justify-between gap-2 mt-2">
          <p
            className="font-tech-mono tabular-nums text-2xl font-bold leading-tight"
            style={{ color: palette.text }}
          >
            {stats.answered}
            <span className="text-[0.8rem] font-semibold" style={{ color: palette.muted }}>
              /{stats.total}
            </span>
          </p>
          <span
            className="font-tech-mono tabular-nums text-xs font-bold"
            style={{ color: done ? '#16a34a' : palette.muted }}
          >
            {stats.total === 0 ? 'set items' : `${stats.percent}%`}
          </span>
        </div>

        <div className="mt-1.5">
          <DualToneBar
            percent={stats.percent}
            color={done ? '#16a34a' : barColor}
            trackColor={palette.isDark ? accent.softBgDark : accent.softBg}
            height={7}
          />
        </div>

        <div className="flex items-center gap-2 mt-2">
          {DIFFICULTIES.map((level) => (
            <span key={level} className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[level] }} />
              <span className="font-tech-mono tabular-nums text-[0.7rem]" style={{ color: palette.muted }}>
                {stats.difficulties[level]}
              </span>
            </span>
          ))}
          {store.setNotes?.[def.id] && (
            <span className="ml-auto text-[0.7rem] font-semibold" style={{ color: palette.accent }}>
              Note
            </span>
          )}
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
        className="absolute top-1.5 left-1.5 z-10 p-1 rounded-md opacity-60 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.12)', color: accent.ink, touchAction: 'none' }}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {!editing && (
        <button
          type="button"
          onClick={onStartRename}
          aria-label={`Rename ${def.label}`}
          title="Rename"
          className="absolute top-1.5 right-1.5 z-10 p-1 rounded-md opacity-60 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.12)', color: accent.ink }}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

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
  palette: ProgressPalette;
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
        className="w-full max-w-2xl rounded-2xl border my-4 overflow-hidden"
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
            <label className="text-[0.8rem] font-semibold" style={{ color: palette.muted }}>
              Items
            </label>
            <input
              type="number"
              min={0}
              max={500}
              value={set.itemCount}
              onChange={(e) => onChange(setItemCount(store, def, Number(e.target.value)))}
              className="w-20 px-2 py-1 rounded-lg border font-mono tabular-nums text-[0.8rem] text-center"
              style={{ borderColor: palette.border, backgroundColor: palette.subtle, color: palette.text }}
              aria-label="Number of items in set"
            />
            <div className="flex items-center gap-2.5 ml-auto">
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

          <DualToneBar
            percent={stats.percent}
            color={palette.accent}
            trackColor={palette.isDark ? `${palette.accent}30` : `${palette.accent}24`}
            height={8}
          />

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
                                  aria-label={`Item ${item} ${DIFFICULTY_LABEL[option]}`}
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
                              backgroundColor: answered ? 'rgba(22,163,74,0.16)' : `${palette.border}88`,
                              color: answered ? '#16a34a' : palette.muted,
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
              onClick={() => onChange(clearSetProgress(store, def))}
              className="text-[0.8rem] underline cursor-pointer"
              style={{ color: palette.muted }}
            >
              clear this set
            </button>
            <button
              type="button"
              onClick={() => onChange(markAllSetAnswered(store, def))}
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

interface TopicSectionProps {
  topic: ReviewTopic;
  sets: ProblemSetDef[];
  stats: TopicStats;
  store: ProgressStore;
  palette: ProgressPalette;
  today: string;
  editing: DragPayload | null;
  dragging: DragPayload | null;
  startDrag: (payload: DragPayload) => (e: ReactPointerEvent<Element>) => void;
  setEditing: (next: DragPayload | null) => void;
  commitName: (kind: DragPayload['kind'], id: string, name: string) => void;
  setOpenSetId: (id: string) => void;
  onDeadlineChange: (deadline: string | null) => void;
  onAddSet: () => void;
}

function TopicSection({
  topic,
  sets,
  stats,
  store,
  palette,
  today,
  editing,
  dragging,
  startDrag,
  setEditing,
  commitName,
  setOpenSetId,
  onDeadlineChange,
  onAddSet,
}: TopicSectionProps) {
  const behind = stats.paceDelta !== null && stats.paceDelta < 0;
  const topicDragging = dragging?.kind === 'topic' && dragging.id === topic.id;
  const areaAccent = AREA_ACCENTS[topic.area];
  const statusMeta = classifyTopicStatus(stats);

  return (
    <div
      data-drag-kind="topic"
      data-drag-id={topic.id}
      className="relative group/topic rounded-2xl border p-4"
      style={{
        backgroundColor: palette.card,
        borderColor: palette.border,
        ...(topicDragging ? { pointerEvents: 'none', opacity: 0.7 } : {}),
      }}
    >
      {/* Minimal Topic Heading */}
      <div className="flex flex-wrap items-center gap-2.5 mb-3">
        <button
          type="button"
          onPointerDown={startDrag({ kind: 'topic', id: topic.id })}
          aria-label={`Reorder ${topic.name}`}
          title="Hold and drag to reorder"
          className="px-1 py-0.5 rounded text-xs font-mono opacity-40 group-hover/topic:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing select-none"
          style={{ color: palette.muted, touchAction: 'none' }}
        >
          ::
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
          className="font-tech-mono tabular-nums text-sm font-semibold"
          style={{ color: palette.muted }}
        >
          {stats.answered}/{stats.totalItems} ({stats.percent}%)
        </span>
        <span
          className="ml-auto text-xs font-bold"
          style={{ color: statusMeta.color }}
        >
          {statusMeta.label}
        </span>
      </div>

      {/*
        Two-zone body: probsets grid on the left, fixed-width deadline & daily
        pace column on the right. Every topic shares the exact same right column
        width so dates and suggested problems/day align vertically across all
        topics regardless of how many problem sets each topic contains.
      */}
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-1 min-w-0 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {sets.map((def) => (
            <SetCard
              key={def.id}
              def={def}
              areaId={topic.area}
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
            onClick={onAddSet}
            className="rounded-2xl border border-dashed flex items-center justify-center min-h-[8.5rem] text-sm font-bold cursor-pointer transition-colors"
            style={{ borderColor: palette.border, color: palette.muted }}
          >
            + Add set
          </button>
        </div>

        <div
          data-topic-deadline-col="true"
          className="w-full md:w-[320px] shrink-0 flex items-center gap-2.5 md:pl-4 md:border-l"
          style={{ borderColor: palette.border }}
        >
          <input
            type="date"
            value={stats.deadline ?? ''}
            min={today}
            onChange={(e) => onDeadlineChange(e.target.value || null)}
            className="w-[11rem] shrink-0 px-3 py-2 rounded-lg border text-sm font-mono"
            style={{
              borderColor: palette.border,
              backgroundColor: palette.subtle,
              color: palette.text,
            }}
            aria-label={`Deadline for ${topic.name}`}
          />
          {stats.deadline ? (
            <span className="flex items-center gap-2 whitespace-nowrap min-w-0">
              <span
                className="font-tech-mono tabular-nums text-sm font-bold"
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
                  backgroundColor: behind ? 'rgba(244,63,94,0.14)' : areaAccent.bg,
                  color: behind ? '#f43f5e' : areaAccent.ink,
                }}
                title="Suggested problems per day"
              >
                <span className="text-xl leading-none">{stats.perDay ?? 0}</span>
                <span className="text-[0.75rem]">/day</span>
              </span>
            </span>
          ) : null}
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

  const loadedFor = useRef<string | null>(ownerId);
  useEffect(() => {
    if (loadedFor.current !== ownerId) {
      loadedFor.current = ownerId;
      setStore(loadProgress(ownerId));
      return;
    }
    saveProgress(ownerId, store);
  }, [ownerId, store]);

  const palette: ProgressPalette = {
    text: themeConfig.textPrimary,
    muted: themeConfig.textMuted,
    card: themeConfig.bgCard,
    subtle: themeConfig.bgCardSubtle,
    border: themeConfig.border,
    accent: themeConfig.accent,
    accentText: themeConfig.accentText,
    track: themeConfig.border,
    isDark: themeConfig.category === 'dark',
  };

  const curriculum = useMemo(() => resolveCurriculum(store, isAdmin), [store, isAdmin]);
  const today = todayKey();

  const statsMap = useMemo(() => {
    const map: Record<string, TopicStats> = {};
    for (const topic of curriculum.topics) {
      map[topic.id] = computeTopicStats(topic.id, store, undefined, curriculum.sets);
    }
    return map;
  }, [curriculum, store]);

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

  const scopedTopics = useMemo(
    () => topicsForArea(area, curriculum.topics),
    [area, curriculum.topics]
  );

  const scopeStats = useMemo(
    () =>
      area === 'all'
        ? overall
        : computeOverall(
            store,
            scopedTopics.map((t) => t.id),
            undefined,
            curriculum.sets
          ),
    [area, overall, store, scopedTopics, curriculum.sets]
  );

  const areaSummaries = useMemo(
    () =>
      REVIEW_AREAS.map((a) => {
        const topics = curriculum.topics.filter((t) => t.area === a.id);
        const ids = topics.map((t) => t.id);
        const stats = computeOverall(store, ids, undefined, curriculum.sets);
        return { area: a, topics, stats };
      }),
    [curriculum, store]
  );

  const dailyTrend = useMemo(
    () => computeDailyTrend(store, curriculum.topics, curriculum.sets, area, 14),
    [store, curriculum.topics, curriculum.sets, area]
  );

  const examDays = daysUntil(store.examDate);
  const examClearingPace =
    examDays !== null && examDays > 0 && overall.remaining > 0
      ? Math.ceil(overall.remaining / examDays)
      : null;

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

  const scopeAccent = area === 'all' ? null : AREA_ACCENTS[area];
  const scopeBarColor = scopeAccent
    ? palette.isDark
      ? scopeAccent.barDark
      : scopeAccent.barLight
    : palette.accent;

  const visibleAreas = area === 'all' ? areaSummaries : areaSummaries.filter((s) => s.area.id === area);

  return (
    <div className="w-full max-w-[1600px] mx-auto pb-16 space-y-5">
      {/* Minimal Header + Color-Coded Area Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-arnie text-3xl font-bold" style={{ color: palette.text }}>
            Progress Checker
          </h1>
          <p className="text-sm mt-0.5" style={{ color: palette.muted }}>
            {overall.answered}/{overall.totalItems} solved · {overall.percent}% complete across{' '}
            {curriculum.topics.length} topic{curriculum.topics.length === 1 ? '' : 's'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border p-1 self-start sm:self-auto"
          style={{ borderColor: palette.border, backgroundColor: palette.card }}
          role="group"
          aria-label="Subject area filter"
        >
          {(['all', ...REVIEW_AREAS.map((a) => a.id)] as const).map((id) => {
            const active = area === id;
            const accent = id === 'all' ? null : AREA_ACCENTS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setArea(id)}
                className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active
                    ? accent
                      ? accent.bg
                      : palette.accent
                    : 'transparent',
                  color: active
                    ? accent
                      ? accent.ink
                      : palette.accentText
                    : palette.muted,
                }}
              >
                {id === 'all' ? 'All areas' : id}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal Summary + Daily Trend Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        <div
          data-themed-card="true"
          className="rounded-2xl border p-4 flex flex-col justify-between gap-4"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
        >
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                {area === 'all' ? 'Overall Progress' : `${area} Progress`}
              </span>
              <span className="font-tech-mono tabular-nums text-xl font-bold" style={{ color: palette.text }}>
                {scopeStats.percent}%
              </span>
            </div>

            <DualToneBar
              percent={scopeStats.percent}
              color={scopeBarColor}
              trackColor={
                scopeAccent
                  ? palette.isDark
                    ? scopeAccent.softBgDark
                    : scopeAccent.softBg
                  : palette.subtle
              }
              height={9}
            />

            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div>
                <p style={{ color: palette.muted }}>Solved</p>
                <p className="font-tech-mono tabular-nums text-sm font-bold" style={{ color: palette.text }}>
                  {scopeStats.answered}/{scopeStats.totalItems}
                </p>
              </div>
              <div>
                <p style={{ color: palette.muted }}>Supposed</p>
                <p
                  className="font-tech-mono tabular-nums text-sm font-bold"
                  style={{ color: scopeStats.topicsOverdue > 0 ? '#f43f5e' : palette.text }}
                >
                  {scopeStats.dueToday}/day
                </p>
              </div>
              <div>
                <p style={{ color: palette.muted }}>Flags</p>
                <p className="font-tech-mono tabular-nums text-sm font-bold" style={{ color: palette.text }}>
                  {scopeStats.difficulties.easy}E·{scopeStats.difficulties.medium}M·{scopeStats.difficulties.hard}H
                </p>
              </div>
            </div>

            {area === 'all' && (
              <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: palette.border }}>
                {areaSummaries.map(({ area: a, stats }) => {
                  const accent = AREA_ACCENTS[a.id];
                  const bar = palette.isDark ? accent.barDark : accent.barLight;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setArea(a.id)}
                      className="w-full flex items-center gap-2.5 text-xs py-1 rounded-lg hover:opacity-85 cursor-pointer"
                    >
                      <span
                        className="w-12 text-center font-bold py-0.5 rounded shrink-0"
                        style={{ backgroundColor: accent.bg, color: accent.ink }}
                      >
                        {a.short}
                      </span>
                      <div className="flex-1 min-w-0">
                        <DualToneBar
                          percent={stats.percent}
                          color={bar}
                          trackColor={palette.isDark ? accent.softBgDark : accent.softBg}
                          height={6}
                        />
                      </div>
                      <span
                        className="font-tech-mono tabular-nums w-14 text-right shrink-0"
                        style={{ color: palette.muted }}
                      >
                        {stats.answered}/{stats.totalItems}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t space-y-2" style={{ borderColor: palette.border }}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: palette.muted }}>
                <CalendarDays className="w-4 h-4" aria-hidden />
                <span>Board Exam</span>
              </span>
              <span className="font-tech-mono tabular-nums font-bold" style={{ color: palette.text }}>
                {examDays === null
                  ? 'Not set'
                  : examDays > 0
                  ? `${examDays}d${examClearingPace !== null ? ` · ${examClearingPace}/day` : ''}`
                  : examDays === 0
                  ? 'Today'
                  : `${Math.abs(examDays)}d ago`}
              </span>
            </div>
            <input
              type="date"
              value={store.examDate ?? ''}
              onChange={(e) => setStore(setExamDate(store, e.target.value || null))}
              className="w-full px-2.5 py-1.5 rounded-lg border font-mono text-xs"
              style={{
                borderColor: palette.border,
                backgroundColor: palette.subtle,
                color: palette.text,
              }}
              aria-label="Board exam date"
            />
          </div>
        </div>

        <DailyTrendChartCard trend={dailyTrend} area={area} palette={palette} />
      </div>

      {/* Topics & Probsets Checklist */}
      <div className="space-y-6">
        {visibleAreas.map(({ area: a, topics }) => {
          const accent = AREA_ACCENTS[a.id];
          const areaNoteText = notePreview(store.areaNotes?.[a.id] ?? '');
          return (
            <section key={a.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="px-2.5 py-0.5 rounded-md text-xs font-bold shrink-0"
                    style={{ backgroundColor: accent.bg, color: accent.ink }}
                  >
                    {a.short}
                  </span>
                  <h2 className="text-sm font-bold truncate" style={{ color: palette.text }}>
                    {a.name}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setNotesTarget({ kind: 'area', id: a.id })}
                  className="text-xs font-semibold hover:underline cursor-pointer truncate max-w-[260px]"
                  style={{ color: palette.accent }}
                >
                  {areaNoteText ? `Notes: ${areaNoteText}` : '+ Area notes'}
                </button>
              </div>

              <div className="space-y-3">
                {topics.map((topic) => (
                  <TopicSection
                    key={topic.id}
                    topic={topic}
                    sets={setsForTopic(topic.id, curriculum.sets)}
                    stats={statsMap[topic.id]}
                    store={store}
                    palette={palette}
                    today={today}
                    editing={editing}
                    dragging={dragging}
                    startDrag={startDrag}
                    setEditing={setEditing}
                    commitName={commitName}
                    setOpenSetId={setOpenSetId}
                    onDeadlineChange={(deadline) =>
                      setStore(setTopicDeadline(store, topic.id, deadline))
                    }
                    onAddSet={() => handleAddSet(topic.id)}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => handleAddTopic(a.id)}
                  className="w-full rounded-xl border border-dashed py-2.5 text-sm font-bold cursor-pointer transition-colors"
                  style={{ borderColor: palette.border, color: palette.muted }}
                >
                  + Add topic
                </button>
              </div>
            </section>
          );
        })}
      </div>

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
