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
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Pencil,
  Timer,
  Trash2,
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
  collectKnownCoveredTopics,
  computeOverall,
  computeRangeProgress,
  computeSetStats,
  computeTopicStats,
  daysUntil,
  deleteSet,
  deleteTopic,
  findCoveredTopicForItem,
  findFirstUnansweredItem,
  isProbsetExcludedFromTrend,
  loadProgress,
  loadSetScrollTop,
  markAllSetAnswered,
  moveSet,
  moveTopic,
  nextUnlabeledRangeStart,
  removeSetTopicRange,
  renameSet,
  renameTopic,
  resolveCurriculum,
  saveProgress,
  saveSetScrollTop,
  setAreaNote,
  setExamDate,
  setItemCount,
  setItemDifficulty,
  setProgressFor,
  setSetNote,
  setTopicDeadline,
  setTopicRangeTarget,
  setsForTopic,
  toggleAnswered,
  toggleProbsetTrendExcluded,
  todayKey,
  topicsForArea,
  upsertSetTopicRange,
  type Difficulty,
  type ProblemSetDef,
  type ProgressStore,
  type ReviewAreaId,
  type ReviewTopic,
  type SetTopicRange,
  type TopicStats,
} from '../data/progressChecker';
import {
  AREA_ACCENTS,
  classifyTopicStatus,
  computeDailyTrend,
  computeDayStreak,
  computeDifficultyFocusAnalytics,
  getDueTodayProbsets,
  snapshotDailyTargets,
} from '../data/progressDashboard';
import {
  BoardExamBanner,
  DailyTrendChartCard,
  DifficultyFocusCard,
  DualToneBar,
  RingAnalyticsRow,
  type ProgressPalette,
} from './progress/ProgressCharts';
import { FlipClockTimer } from './progress/FlipClockTimer';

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

function useReorder(
  onMove: (dragged: DragPayload, over: DragPayload) => void,
  onDrop?: (dragged: DragPayload, clientX: number, clientY: number) => void
) {
  const [pressed, setPressed] = useState<DragPayload | null>(null);
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const latestPointer = useRef({ x: 0, y: 0 });
  const wasDraggedRef = useRef(false);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;

  const consumeWasDragged = () => {
    if (!wasDraggedRef.current) return false;
    wasDraggedRef.current = false;
    return true;
  };

  const startDrag = (payload: DragPayload) => (event: ReactPointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.pointerType === 'mouse') {
      event.preventDefault();
    }
    origin.current = { x: event.clientX, y: event.clientY };
    latestPointer.current = { x: event.clientX, y: event.clientY };
    wasDraggedRef.current = false;
    setPressed(payload);
  };

  useEffect(() => {
    if (!pressed) return;
    const promote = (x: number, y: number) => {
      wasDraggedRef.current = true;
      setPointerPos({ x, y });
      setDragging(pressed);
      setPressed(null);
    };
    const timer = window.setTimeout(
      () => promote(latestPointer.current.x, latestPointer.current.y),
      160
    );
    const onPointerMove = (event: PointerEvent) => {
      latestPointer.current = { x: event.clientX, y: event.clientY };
      if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) <= 6) {
        return;
      }
      window.clearTimeout(timer);
      promote(event.clientX, event.clientY);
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
      latestPointer.current = { x: event.clientX, y: event.clientY };
      setPointerPos({ x: event.clientX, y: event.clientY });
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const over = (under as HTMLElement | null)?.closest?.(
        `[data-drag-kind="${dragging.kind}"]`
      ) as HTMLElement | null;
      if (!over) return;
      const id = over.dataset.dragId;
      if (!id || id === dragging.id) return;
      moveRef.current(dragging, { kind: dragging.kind, id });
    };
    const stop = (event: PointerEvent) => {
      if (event.type === 'pointerup') {
        dropRef.current?.(dragging, event.clientX, event.clientY);
      }
      window.setTimeout(() => {
        wasDraggedRef.current = false;
      }, 0);
      setPointerPos(null);
      setDragging(null);
    };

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

  return { dragging, pointerPos, startDrag, consumeWasDragged };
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
  onContextMenu,
  editing,
  onStartRename,
  onCommitName,
  onCancelRename,
  dragHandle,
  consumeWasDragged,
  dragging,
  highlighted = false,
  excludedFromTrend = false,
}: {
  def: ProblemSetDef;
  areaId: ReviewAreaId;
  store: ProgressStore;
  palette: ProgressPalette;
  onOpen: () => void;
  onContextMenu?: (event: ReactMouseEvent<HTMLDivElement>) => void;
  editing: boolean;
  onStartRename: () => void;
  onCommitName: (next: string) => void;
  onCancelRename: () => void;
  dragHandle: (event: ReactPointerEvent) => void;
  consumeWasDragged?: () => boolean;
  dragging: boolean;
  highlighted?: boolean;
  excludedFromTrend?: boolean;
}) {
  const stats = computeSetStats(def, store);
  const rangeCount = setProgressFor(store, def).topicRanges?.length ?? 0;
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
  const shellStyle: CSSProperties = {
    backgroundColor: palette.card,
    borderColor: highlighted ? palette.accent : done ? '#16a34a' : palette.border,
    ...(highlighted ? { boxShadow: `0 0 0 2px ${palette.accent}` } : {}),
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
            {stats.total === 0 && stats.rawTotal === 0
              ? 'set items'
              : stats.hasCustomTargets && stats.rawTotal > stats.total
              ? `${stats.percent}% · of ${stats.rawTotal}`
              : `${stats.percent}%`}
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
          {(rangeCount > 0 || store.setNotes?.[def.id] || excludedFromTrend) && (
            <span className="ml-auto flex items-center gap-1.5 text-[0.68rem] font-semibold min-w-0">
              {excludedFromTrend && (
                <span
                  className="inline-flex items-center gap-0.5 whitespace-nowrap"
                  style={{ color: palette.muted }}
                  title="Excluded from trend line — right-click to include again"
                >
                  <EyeOff className="w-3 h-3 shrink-0" aria-hidden />
                  <span>Off trend</span>
                </span>
              )}
              {rangeCount > 0 && (
                <span className="whitespace-nowrap" style={{ color: palette.muted }}>
                  {rangeCount} {rangeCount === 1 ? 'topic' : 'topics'}
                </span>
              )}
              {store.setNotes?.[def.id] && (
                <span className="whitespace-nowrap" style={{ color: palette.accent }}>
                  Note
                </span>
              )}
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
      data-due-today-highlighted={highlighted ? 'true' : undefined}
      data-trend-excluded={excludedFromTrend ? 'true' : undefined}
      onContextMenu={(event) => {
        if (editing) return;
        event.preventDefault();
        event.stopPropagation();
        onContextMenu?.(event);
      }}
      className="relative group"
      style={{
        scrollMarginTop: '96px',
        ...(dragging ? { pointerEvents: 'none', opacity: 0.7 } : {}),
      }}
    >
      {editing ? (
        <div className={shellClass} style={shellStyle}>
          {content}
        </div>
      ) : (
        <button
          type="button"
          data-themed-card="true"
          onPointerDown={dragHandle}
          onClick={() => {
            if (consumeWasDragged?.()) return;
            onOpen();
          }}
          className={`${shellClass} select-none`}
          style={shellStyle}
        >
          {content}
        </button>
      )}

      <button
        type="button"
        onPointerDown={dragHandle}
        aria-label={`Reorder ${def.label}`}
        title="Hold and drag to move or delete"
        className="absolute top-1.5 left-1.5 z-10 p-1 rounded-md opacity-60 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.12)', color: accent.ink, touchAction: 'none' }}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {!editing && (
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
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
  area,
  store,
  ownerId,
  palette,
  onClose,
  onChange,
  onOpenNotes,
}: {
  def: ProblemSetDef;
  area: ReviewAreaId;
  store: ProgressStore;
  ownerId: string | null;
  palette: ProgressPalette;
  onClose: () => void;
  onChange: (next: ProgressStore) => void;
  onOpenNotes: () => void;
}) {
  const set = setProgressFor(store, def);
  const ranges = set.topicRanges ?? [];
  const knownCoveredTopics = useMemo(() => collectKnownCoveredTopics(store), [store]);
  const stats = computeSetStats(def, store);
  const note = store.setNotes?.[def.id] ?? '';
  const preview = notePreview(note);
  const items = Array.from({ length: set.itemCount }, (_, i) => i + 1);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const theadRef = useRef<HTMLTableSectionElement | null>(null);
  const latestScrollTopRef = useRef(0);
  const hasUserScrolledRef = useRef(false);

  const [rangeFrom, setRangeFrom] = useState<string>(() =>
    set.itemCount > 0 ? String(nextUnlabeledRangeStart(set.itemCount, ranges)) : '1'
  );
  const [rangeTo, setRangeTo] = useState<string>(() =>
    set.itemCount > 0 ? String(set.itemCount) : ''
  );
  const [rangeLabel, setRangeLabel] = useState('');
  const [rangeTarget, setRangeTarget] = useState('');
  const rangesOpenKey = `ce_progress_ranges_open_${ownerId ?? 'anon'}_${def.id}`;
  const [rangesOpen, setRangesOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(rangesOpenKey);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {}
    return ranges.length === 0;
  });

  const flipClockVisibleKey = `ce_progress_flip_clock_visible_${ownerId ?? 'anon'}`;
  const [showClock, setShowClock] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(flipClockVisibleKey);
      if (saved === '0') return false;
      if (saved === '1') return true;
    } catch {}
    return true;
  });

  const toggleClock = () => {
    setShowClock((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(flipClockVisibleKey, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const toggleRangesOpen = () => {
    setRangesOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(rangesOpenKey, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const rangeSpanPreview = useMemo(() => {
    if (set.itemCount <= 0) return 0;
    const f = Number(rangeFrom);
    const t = Number(rangeTo);
    if (!Number.isFinite(f) || !Number.isFinite(t)) return 0;
    const cf = Math.max(1, Math.min(set.itemCount, Math.round(f)));
    const ct = Math.max(1, Math.min(set.itemCount, Math.round(t)));
    return Math.abs(ct - cf) + 1;
  }, [rangeFrom, rangeTo, set.itemCount]);

  const rangeProgressByRangeId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeRangeProgress>>();
    for (const r of ranges) {
      map.set(r.id, computeRangeProgress(set, r));
    }
    return map;
  }, [ranges, set]);

  const findRangeForItem = (item: number): SetTopicRange | undefined =>
    ranges.find((r) => item >= r.from && item <= r.to);

  useEffect(() => {
    if (set.itemCount <= 0) {
      setRangeFrom('1');
      setRangeTo('');
      setRangeTarget('');
      return;
    }
    const nextStart = nextUnlabeledRangeStart(set.itemCount, ranges);
    setRangeFrom(String(nextStart));
    setRangeTo(String(set.itemCount));
  }, [def.id, set.itemCount]);

  const scrollToItem = (itemNumber: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const row = container.querySelector<HTMLTableRowElement>(
      `tr[data-item-number="${itemNumber}"]`
    );
    if (!row) return;
    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const theadHeight = theadRef.current?.getBoundingClientRect().height ?? 0;
    const rowHeight = rowRect.height || 34;
    const offsetWithinScroll = rowRect.top - containerRect.top + container.scrollTop;
    container.scrollTop = Math.max(0, offsetWithinScroll - theadHeight - rowHeight);
    latestScrollTopRef.current = container.scrollTop;
    hasUserScrolledRef.current = true;
    saveSetScrollTop(ownerId, def.id, latestScrollTopRef.current);
  };

  const handleAddTopicRange = (event: FormEvent) => {
    event.preventDefault();
    if (set.itemCount <= 0) return;
    const label = rangeLabel.trim();
    if (!label) return;
    const parsedFrom = Number(rangeFrom);
    const parsedTo = Number(rangeTo);
    if (!Number.isFinite(parsedFrom) || !Number.isFinite(parsedTo)) return;
    const parsedTarget =
      rangeTarget.trim() !== '' && Number.isFinite(Number(rangeTarget))
        ? Number(rangeTarget)
        : null;
    const nextStore = upsertSetTopicRange(
      store,
      def,
      parsedFrom,
      parsedTo,
      label,
      parsedTarget
    );
    const nextRanges = setProgressFor(nextStore, def).topicRanges ?? [];
    onChange(nextStore);
    setRangeLabel('');
    setRangeTarget('');
    setRangeFrom(String(nextUnlabeledRangeStart(set.itemCount, nextRanges)));
    setRangeTo(String(set.itemCount));
  };

  // Restore the exact scroll position where the user left off in this probset;
  // if none has been saved yet (e.g. a fresh session with items 1–50 marked),
  // jump straight to the first unanswered item so they never have to re-scroll.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const savedScroll = loadSetScrollTop(ownerId, def.id);
    if (savedScroll !== null) {
      container.scrollTop = savedScroll;
      latestScrollTopRef.current = container.scrollTop;
    } else {
      const targetItem = findFirstUnansweredItem(set.itemCount, set.answered, ranges);
      if (targetItem && targetItem > 1) {
        const row = container.querySelector<HTMLTableRowElement>(
          `tr[data-item-number="${targetItem}"]`
        );
        if (row) {
          const containerRect = container.getBoundingClientRect();
          const rowRect = row.getBoundingClientRect();
          const theadHeight = theadRef.current?.getBoundingClientRect().height ?? 0;
          const rowHeight = rowRect.height || 34;
          const offsetWithinScroll = rowRect.top - containerRect.top + container.scrollTop;
          container.scrollTop = Math.max(0, offsetWithinScroll - theadHeight - rowHeight);
          latestScrollTopRef.current = container.scrollTop;
        }
      }
    }

    return () => {
      if (hasUserScrolledRef.current || latestScrollTopRef.current > 0) {
        saveSetScrollTop(ownerId, def.id, latestScrollTopRef.current);
      }
    };
  }, [def.id, ownerId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl my-4 flex flex-col gap-3 min-[1140px]:block"
        onClick={(e) => e.stopPropagation()}
      >
        {showClock && (
          <div className="self-center min-[1140px]:absolute min-[1140px]:left-[calc(100%+16px)] min-[1140px]:top-0">
            <FlipClockTimer area={area} palette={palette} />
          </div>
        )}

        <div
          data-testid="probset-detail-modal"
          className="w-full rounded-2xl border overflow-hidden"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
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
                {stats.hasCustomTargets && stats.rawTotal > stats.total
                  ? ` · scoped from ${stats.rawTotal} items`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleClock}
                aria-pressed={showClock}
                data-testid="toggle-flip-clock-btn"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                style={{
                  borderColor: showClock ? palette.accent : palette.border,
                  backgroundColor: showClock ? `${palette.accent}18` : palette.subtle,
                  color: showClock ? palette.accent : palette.muted,
                }}
              >
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span>{showClock ? 'Hide clock' : 'Show clock'}</span>
              </button>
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

          <div
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: palette.border, backgroundColor: palette.subtle }}
          >
            <button
              type="button"
              onClick={toggleRangesOpen}
              aria-expanded={rangesOpen}
              aria-controls={`covered-topics-panel-${def.id}`}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer transition-opacity hover:opacity-90"
              style={{ color: palette.text }}
            >
              <span className="text-sm font-bold" style={{ color: palette.text }}>
                Covered topics by item range
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="font-tech-mono tabular-nums text-[0.75rem]" style={{ color: palette.muted }}>
                  {ranges.length > 0
                    ? `${ranges.length} ${ranges.length === 1 ? 'range' : 'ranges'}`
                    : set.itemCount === 0
                    ? 'Set items first'
                    : 'None yet'}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${rangesOpen ? 'rotate-180' : ''}`}
                  style={{ color: palette.muted }}
                />
              </span>
            </button>

            {rangesOpen && (
              <div
                id={`covered-topics-panel-${def.id}`}
                className="px-3 pb-3 pt-2 space-y-2 border-t"
                style={{ borderColor: palette.border }}
              >
                {set.itemCount === 0 ? (
                  <p className="text-[0.8rem]" style={{ color: palette.muted }}>
                    Set how many items this probset has above before labeling topic ranges.
                  </p>
                ) : (
                  <>
                <form onSubmit={handleAddTopicRange} className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={set.itemCount}
                    value={rangeFrom}
                    onChange={(e) => setRangeFrom(e.target.value)}
                    aria-label="Range start item"
                    className="w-16 px-2 py-1 rounded-lg border font-mono tabular-nums text-[0.8rem] text-center"
                    style={{ borderColor: palette.border, backgroundColor: palette.card, color: palette.text }}
                  />
                  <span className="text-xs font-bold" style={{ color: palette.muted }}>
                    to
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={set.itemCount}
                    value={rangeTo}
                    onChange={(e) => setRangeTo(e.target.value)}
                    aria-label="Range end item"
                    className="w-16 px-2 py-1 rounded-lg border font-mono tabular-nums text-[0.8rem] text-center"
                    style={{ borderColor: palette.border, backgroundColor: palette.card, color: palette.text }}
                  />
                  <input
                    type="text"
                    value={rangeLabel}
                    onChange={(e) => setRangeLabel(e.target.value)}
                    list={`covered-topics-${def.id}`}
                    placeholder="Specific topic covered (e.g. Quadratics)"
                    aria-label="Specific covered topic"
                    className="flex-1 min-w-[170px] px-2.5 py-1 rounded-lg border text-[0.8rem]"
                    style={{ borderColor: palette.border, backgroundColor: palette.card, color: palette.text }}
                  />
                  <datalist id={`covered-topics-${def.id}`}>
                    {knownCoveredTopics.map((topicName) => (
                      <option key={topicName} value={topicName} />
                    ))}
                  </datalist>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`range-target-${def.id}`}
                      className="text-[0.72rem] font-bold uppercase tracking-wide whitespace-nowrap"
                      style={{ color: palette.muted }}
                      title="Optional: set how many items you plan to answer from this topic range"
                    >
                      Goal
                    </label>
                    <input
                      id={`range-target-${def.id}`}
                      type="number"
                      min={0}
                      max={Math.max(0, rangeSpanPreview)}
                      value={rangeTarget}
                      onChange={(e) => setRangeTarget(e.target.value)}
                      placeholder={rangeSpanPreview > 0 ? `All (${rangeSpanPreview})` : 'All'}
                      aria-label="Target items to answer in range"
                      className="w-20 px-2 py-1 rounded-lg border font-mono tabular-nums text-[0.8rem] text-center"
                      style={{ borderColor: palette.border, backgroundColor: palette.card, color: palette.text }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!rangeLabel.trim()}
                    className="px-3 py-1 rounded-lg text-[0.8rem] font-bold transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{ backgroundColor: palette.accent, color: palette.accentText }}
                  >
                    Add
                  </button>
                </form>

                {ranges.length > 0 && (
                  <div className="space-y-1.5 pt-0.5">
                    {ranges.map((r) => {
                      const rp = rangeProgressByRangeId.get(r.id) ?? computeRangeProgress(set, r);
                      return (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[0.78rem]"
                          style={{
                            borderColor: rp.isComplete ? '#16a34a66' : palette.border,
                            backgroundColor: rp.isComplete ? 'rgba(22, 163, 74, 0.08)' : palette.card,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => scrollToItem(r.from)}
                            title={`Jump to item ${r.from}`}
                            className="font-semibold cursor-pointer hover:underline text-left flex items-center gap-1.5 min-w-0"
                            style={{ color: palette.text }}
                          >
                            <span className="font-tech-mono tabular-nums shrink-0" style={{ color: palette.accent }}>
                              {r.from === r.to ? r.from : `${r.from}–${r.to}`}
                            </span>
                            <span className="truncate">{r.topicLabel}</span>
                          </button>

                          <div className="flex items-center gap-2 ml-auto shrink-0">
                            <span
                              className="font-tech-mono tabular-nums text-[0.72rem] font-bold"
                              style={{ color: rp.isComplete ? '#16a34a' : palette.muted }}
                              title={
                                rp.isCustomTarget
                                  ? `${rp.answered} solved of ${rp.target} target items (${rp.span} in range)`
                                  : `${rp.answered} solved of ${rp.span} items in range`
                              }
                            >
                              {rp.answered}/{rp.target}
                              {rp.isCustomTarget ? ` (of ${rp.span})` : ''}
                              {rp.isComplete ? ' ✓' : ''}
                            </span>

                            <div className="flex items-center gap-1">
                              <span className="text-[0.68rem] font-semibold" style={{ color: palette.muted }}>
                                Goal
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={rp.span}
                                value={r.targetCount ?? rp.span}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  onChange(
                                    setTopicRangeTarget(
                                      store,
                                      def,
                                      r.id,
                                      raw.trim() === '' ? null : Number(raw)
                                    )
                                  );
                                }}
                                aria-label={`Target items for ${r.topicLabel} ${r.from} to ${r.to}`}
                                className="w-14 px-1.5 py-0.5 rounded border font-mono tabular-nums text-[0.75rem] text-center"
                                style={{
                                  borderColor: palette.border,
                                  backgroundColor: palette.subtle,
                                  color: palette.text,
                                }}
                              />
                              {rp.isCustomTarget && (
                                <button
                                  type="button"
                                  onClick={() => onChange(setTopicRangeTarget(store, def, r.id, null))}
                                  className="px-1.5 py-0.5 rounded text-[0.68rem] font-semibold underline cursor-pointer"
                                  style={{ color: palette.muted }}
                                  title={`Reset target to all ${rp.span} items`}
                                >
                                  All
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => onChange(removeSetTopicRange(store, def, r.id))}
                              aria-label={`Remove topic range ${r.from}–${r.to} ${r.topicLabel}`}
                              title="Remove range"
                              className="p-0.5 rounded hover:opacity-75 cursor-pointer"
                              style={{ color: palette.muted }}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                  </>
                )}
              </div>
            )}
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
            <div
              ref={scrollContainerRef}
              onScroll={(e) => {
                const top = e.currentTarget.scrollTop;
                hasUserScrolledRef.current = true;
                latestScrollTopRef.current = top;
                saveSetScrollTop(ownerId, def.id, top);
              }}
              className="max-h-[52vh] overflow-y-auto rounded-xl border"
              style={{ borderColor: palette.border }}
            >
              <table className="w-full text-sm">
                <thead
                  ref={theadRef}
                  className="sticky top-0"
                  style={{ backgroundColor: palette.accent, color: palette.accentText }}
                >
                  <tr>
                    <th className="text-left px-3 py-2 font-bold w-14">Item</th>
                    <th className="text-left px-3 py-2 font-bold">Covered topic</th>
                    <th className="text-left px-3 py-2 font-bold">Difficulty</th>
                    <th className="text-right px-3 py-2 font-bold w-20">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => {
                    const answered = set.answered.includes(item);
                    const level = set.difficulty[item];
                    const itemRange = findRangeForItem(item);
                    const coveredTopic = itemRange?.topicLabel ?? findCoveredTopicForItem(ranges, item);
                    const rangeProg = itemRange ? rangeProgressByRangeId.get(itemRange.id) : undefined;
                    const rangeQuotaMet = Boolean(
                      !answered && rangeProg?.isCustomTarget && rangeProg.isComplete
                    );
                    return (
                      <tr
                        key={item}
                        data-item-number={item}
                        style={{
                          backgroundColor: index % 2 === 0 ? 'transparent' : `${palette.border}55`,
                          borderTop: `1px solid ${palette.border}`,
                          opacity: rangeQuotaMet ? 0.65 : 1,
                        }}
                      >
                        <td className="px-3 py-1.5 font-mono tabular-nums" style={{ color: palette.muted }}>
                          {String(item).padStart(2, '0')}
                        </td>
                        <td className="px-3 py-1.5 max-w-[170px]">
                          {coveredTopic ? (
                            <span
                              className="inline-block max-w-full truncate rounded px-1.5 py-0.5 text-[0.72rem] font-semibold"
                              style={{
                                backgroundColor: `${palette.accent}18`,
                                color: palette.text,
                              }}
                              title={coveredTopic}
                            >
                              {coveredTopic}
                            </span>
                          ) : (
                            <span className="text-[0.75rem]" style={{ color: palette.muted }}>
                              —
                            </span>
                          )}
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
                        <td className="px-3 py-1.5 text-right whitespace-nowrap">
                          {rangeQuotaMet && (
                            <span
                              className="mr-1.5 text-[0.68rem] font-semibold"
                              style={{ color: '#16a34a' }}
                              title="Topic range goal already met"
                            >
                              Goal met
                            </span>
                          )}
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
              onClick={() => {
                hasUserScrolledRef.current = false;
                latestScrollTopRef.current = 0;
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
                saveSetScrollTop(ownerId, def.id, null);
                onChange(clearSetProgress(store, def));
              }}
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
  consumeWasDragged: () => boolean;
  setEditing: (next: DragPayload | null) => void;
  commitName: (kind: DragPayload['kind'], id: string, name: string) => void;
  setOpenSetId: (id: string) => void;
  onSetContextMenu: (def: ProblemSetDef, event: ReactMouseEvent<HTMLDivElement>) => void;
  onDeadlineChange: (deadline: string | null) => void;
  onAddSet: () => void;
  onDeleteTopic: () => void;
  highlighted?: boolean;
  highlightedSetId?: string | null;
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
  consumeWasDragged,
  setEditing,
  commitName,
  setOpenSetId,
  onSetContextMenu,
  onDeadlineChange,
  onAddSet,
  onDeleteTopic,
  highlighted = false,
  highlightedSetId = null,
}: TopicSectionProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const behind = stats.paceDelta !== null && stats.paceDelta < 0;
  const topicDragging = dragging?.kind === 'topic' && dragging.id === topic.id;
  const areaAccent = AREA_ACCENTS[topic.area];
  const statusMeta = classifyTopicStatus(stats);
  const urgentSoon =
    stats.daysLeft !== null && stats.daysLeft <= 7 && !stats.isComplete;

  return (
    <div
      data-drag-kind="topic"
      data-drag-id={topic.id}
      data-topic-id={topic.id}
      data-priority-highlighted={highlighted ? 'true' : undefined}
      className="relative group/topic rounded-2xl border p-4 transition-shadow duration-300"
      style={{
        scrollMarginTop: '96px',
        backgroundColor: palette.card,
        borderColor: highlighted ? palette.accent : palette.border,
        ...(highlighted ? { boxShadow: `0 0 0 2px ${palette.accent}` } : {}),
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
          title={
            stats.rawTotalItems > stats.totalItems
              ? `Goal: ${stats.totalItems} items (scoped from ${stats.rawTotalItems} total handout items)`
              : undefined
          }
        >
          {stats.answered}/{stats.totalItems} ({stats.percent}%)
          {stats.rawTotalItems > stats.totalItems ? ` · of ${stats.rawTotalItems}` : ''}
        </span>
        <span
          className="ml-auto text-xs font-bold"
          style={{ color: statusMeta.color }}
        >
          {statusMeta.label}
        </span>

        {confirmDelete ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onDeleteTopic();
              }}
              aria-label={`Confirm delete ${topic.name}`}
              className="rounded-md px-2 py-0.5 text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: '#e11d48' }}
            >
              Remove?
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-md border px-2 py-0.5 text-xs font-semibold cursor-pointer"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${topic.name}`}
            title="Delete topic"
            className="p-1 rounded-md opacity-55 hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
            style={{ color: palette.muted }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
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
              onContextMenu={(event) => onSetContextMenu(def, event)}
              editing={editing?.kind === 'set' && editing.id === def.id}
              onStartRename={() => setEditing({ kind: 'set', id: def.id })}
              onCommitName={(next) => commitName('set', def.id, next)}
              onCancelRename={() => setEditing(null)}
              dragHandle={startDrag({ kind: 'set', id: def.id })}
              consumeWasDragged={consumeWasDragged}
              dragging={dragging?.kind === 'set' && dragging.id === def.id}
              highlighted={highlightedSetId === def.id}
              excludedFromTrend={isProbsetExcludedFromTrend(store, def.id)}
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
            <span className="flex flex-col items-end gap-1 min-w-0">
              <span className="flex items-center gap-2 whitespace-nowrap">
                <span
                  className="font-tech-mono tabular-nums text-sm font-bold"
                  style={{
                    color: stats.isOverdue || (urgentSoon && (stats.daysLeft ?? 99) <= 2)
                      ? '#f43f5e'
                      : urgentSoon
                      ? '#d97706'
                      : palette.text,
                  }}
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
                  <span className="text-xl leading-none">{stats.todayTarget ?? stats.perDay ?? 0}</span>
                  <span className="text-[0.75rem]">/day</span>
                </span>
              </span>
              {/* How many problems from today's daily quota are still unanswered
                  in this topic, sitting directly under the daily pace. */}
              {(() => {
                const topicLeftToday = stats.leftToday ?? 0;
                const clearedToday = stats.isComplete || topicLeftToday === 0;
                return (
                  <span
                    className="inline-flex items-baseline gap-1 whitespace-nowrap font-tech-mono tabular-nums text-[0.7rem] font-bold"
                    style={{
                      color: clearedToday
                        ? palette.isDark
                          ? '#34d399'
                          : '#047857'
                        : palette.muted,
                    }}
                    title={
                      stats.isComplete
                        ? `All ${stats.totalItems} items answered in ${topic.name}`
                        : topicLeftToday === 0
                        ? `Finished for the day (${stats.remaining} of ${stats.totalItems} left in ${topic.name})`
                        : `${topicLeftToday} left for today (${stats.remaining} of ${stats.totalItems} left in ${topic.name})`
                    }
                  >
                    {stats.isComplete ? (
                      <span>all answered</span>
                    ) : topicLeftToday === 0 ? (
                      <span>finished for the day</span>
                    ) : (
                      <>
                        <span className="text-[0.8rem] leading-none">{topicLeftToday}</span>
                        <span>left</span>
                      </>
                    )}
                  </span>
                );
              })()}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export interface ProgressCheckerProps {
  focusTopicId?: string | null;
  onFocusTopicHandled?: () => void;
  onActivityChange?: (detail: string | undefined) => void;
}

export function ProgressChecker({
  focusTopicId = null,
  onFocusTopicHandled,
  onActivityChange,
}: ProgressCheckerProps = {}) {
  const { themeConfig } = useTheme();
  const { user, profile, isAdmin } = useAuth();
  const ownerId = profile?.uid || user?.uid || null;

  const [store, setStore] = useState<ProgressStore>(() => loadProgress(ownerId));
  const [area, setArea] = useState<ReviewAreaId | 'all'>('all');
  const [openSetId, setOpenSetId] = useState<string | null>(null);
  const [editing, setEditing] = useState<DragPayload | null>(null);
  const [notesTarget, setNotesTarget] = useState<NotesTarget | null>(null);
  const [highlightedTopicId, setHighlightedTopicId] = useState<string | null>(null);
  const [highlightedSetId, setHighlightedSetId] = useState<string | null>(null);
  const [dueTodayOpen, setDueTodayOpen] = useState(false);
  const [setContextMenu, setSetContextMenu] = useState<{
    def: ProblemSetDef;
    x: number;
    y: number;
  } | null>(null);
  const [confirmDeleteSetId, setConfirmDeleteSetId] = useState<string | null>(null);
  const trashZoneRef = useRef<HTMLDivElement | null>(null);

  const loadedFor = useRef<string | null>(ownerId);
  const skipNextSaveRef = useRef(false);
  useEffect(() => {
    if (loadedFor.current !== ownerId) {
      loadedFor.current = ownerId;
      skipNextSaveRef.current = true;
      setStore(loadProgress(ownerId));
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    saveProgress(ownerId, store);
  }, [ownerId, store]);

  useEffect(() => {
    const onRestored = () => {
      skipNextSaveRef.current = true;
      setStore(loadProgress(ownerId));
    };
    window.addEventListener('ce-study-records-restored', onRestored);
    return () => window.removeEventListener('ce-study-records-restored', onRestored);
  }, [ownerId]);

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
  const [today, setToday] = useState<string>(() => todayKey());

  useEffect(() => {
    const syncDay = () => {
      const nextDay = todayKey();
      setToday((prev) => (prev === nextDay ? prev : nextDay));
    };
    const timer = window.setInterval(syncDay, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncDay();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const next = snapshotDailyTargets(store, curriculum.topics, curriculum.sets);
    if (next !== store) {
      setStore(next);
    }
  }, [store, curriculum, today]);

  useEffect(() => {
    if (!focusTopicId) return;
    const match = curriculum.topics.find((t) => t.id === focusTopicId);
    if (!match) {
      onFocusTopicHandled?.();
      return;
    }
    if (area !== 'all' && area !== match.area) {
      setArea('all');
      return;
    }
    const timer = window.setTimeout(() => {
      const targetEl = document.querySelector<HTMLElement>(
        `[data-topic-id="${CSS.escape(focusTopicId)}"]`
      );
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setHighlightedTopicId(focusTopicId);
      onFocusTopicHandled?.();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [focusTopicId, area, curriculum.topics, onFocusTopicHandled]);

  useEffect(() => {
    if (!highlightedTopicId && !highlightedSetId) return;
    const timer = window.setTimeout(() => {
      setHighlightedTopicId(null);
      setHighlightedSetId(null);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [highlightedTopicId, highlightedSetId]);

  useEffect(() => {
    if (!dueTodayOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDueTodayOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dueTodayOpen]);

  useEffect(() => {
    if (!setContextMenu) {
      setConfirmDeleteSetId(null);
      return;
    }
    setConfirmDeleteSetId(null);
    const close = () => setSetContextMenu(null);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-testid="probset-context-menu"]')) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [setContextMenu]);

  const statsMap = useMemo(() => {
    const map: Record<string, TopicStats> = {};
    for (const topic of curriculum.topics) {
      map[topic.id] = computeTopicStats(topic.id, store, undefined, curriculum.sets);
    }
    return map;
  }, [curriculum, store, today]);

  const overall = useMemo(
    () =>
      computeOverall(
        store,
        curriculum.topics.map((t) => t.id),
        undefined,
        curriculum.sets
      ),
    [store, curriculum, today]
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
    [area, overall, store, scopedTopics, curriculum.sets, today]
  );

  const areaSummaries = useMemo(
    () =>
      REVIEW_AREAS.map((a) => {
        const topics = curriculum.topics.filter((t) => t.area === a.id);
        const ids = topics.map((t) => t.id);
        const stats = computeOverall(store, ids, undefined, curriculum.sets);
        return { area: a, topics, stats };
      }),
    [curriculum, store, today]
  );

  const dailyTrend = useMemo(
    () => computeDailyTrend(store, curriculum.topics, curriculum.sets, area, 14),
    [store, curriculum.topics, curriculum.sets, area, today]
  );

  const difficultyAnalytics = useMemo(
    () => computeDifficultyFocusAnalytics(store, curriculum.topics, curriculum.sets, area),
    [store, curriculum.topics, curriculum.sets, area]
  );

  const dueTodaySummary = useMemo(
    () => getDueTodayProbsets(store, curriculum.topics, curriculum.sets, area),
    [store, curriculum.topics, curriculum.sets, area, today]
  );

  const dayStreak = useMemo(
    () => computeDayStreak(store, curriculum.topics, curriculum.sets),
    [store, curriculum.topics, curriculum.sets, today]
  );

  const handleJumpToProbset = (topicId: string, setId: string) => {
    setDueTodayOpen(false);
    window.setTimeout(() => {
      const setEl = document.querySelector<HTMLElement>(
        `[data-drag-kind="set"][data-drag-id="${CSS.escape(setId)}"]`
      );
      const topicEl = document.querySelector<HTMLElement>(
        `[data-topic-id="${CSS.escape(topicId)}"]`
      );
      const targetEl = setEl ?? topicEl;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setHighlightedTopicId(topicId);
      setHighlightedSetId(setId);
    }, 60);
  };

  const examDays = daysUntil(store.examDate);
  const examClearingPace =
    examDays !== null && examDays > 0 && overall.remaining > 0
      ? Math.ceil(overall.remaining / examDays)
      : null;

  const totalPlannedTopics = curriculum.topics.filter((t) => Boolean(store.topicDeadlines[t.id])).length;

  let onTrackCount = 0;
  let behindCount = 0;
  let noDeadlineCount = 0;
  for (const t of scopedTopics) {
    const st = statsMap[t.id];
    if (!st || !st.deadline) {
      noDeadlineCount += 1;
    } else if (st.isOverdue || (st.paceDelta !== null && st.paceDelta < 0)) {
      behindCount += 1;
    } else {
      onTrackCount += 1;
    }
  }
  const flaggedInScope =
    scopeStats.difficulties.easy + scopeStats.difficulties.medium + scopeStats.difficulties.hard;

  const openDef = openSetId ? curriculum.sets.find((d) => d.id === openSetId) ?? null : null;

  useEffect(() => {
    if (!onActivityChange) return;
    if (openDef) {
      const topic = curriculum.topics.find((t) => t.id === openDef.topicId);
      const setStats = computeSetStats(openDef, store);
      const ctxParts = [topic?.area, topic?.name, `${setStats.answered}/${setStats.total}`].filter(Boolean);
      onActivityChange(`Probset: "${openDef.label}" (${ctxParts.join(' · ')})`);
      return;
    }
    if (dueTodayOpen) {
      onActivityChange('Reviewing Due Today Probsets');
      return;
    }
    if (notesTarget) {
      if (notesTarget.kind === 'area') {
        onActivityChange(`Notes: ${notesTarget.id} Area`);
      } else {
        const noteSet = curriculum.sets.find((s) => s.id === notesTarget.id);
        onActivityChange(`Notes: "${noteSet?.label ?? 'Probset'}"`);
      }
      return;
    }
    if (area !== 'all') {
      onActivityChange(`Area Filter: ${area}`);
      return;
    }
    onActivityChange('Review Checklist Overview');
  }, [onActivityChange, openDef, curriculum.topics, curriculum.sets, store, dueTodayOpen, notesTarget, area]);

  const isPointOverTrashZone = (clientX: number, clientY: number): boolean => {
    const el = trashZoneRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    return (
      clientX >= rect.left - pad &&
      clientX <= rect.right + pad &&
      clientY >= rect.top - pad &&
      clientY <= rect.bottom + pad
    );
  };

  const handleDeleteSet = (setId: string) => {
    if (openSetId === setId) setOpenSetId(null);
    if (notesTarget?.kind === 'set' && notesTarget.id === setId) setNotesTarget(null);
    if (editing?.kind === 'set' && editing.id === setId) setEditing(null);
    if (highlightedSetId === setId) setHighlightedSetId(null);
    if (setContextMenu?.def.id === setId) setSetContextMenu(null);
    setConfirmDeleteSetId(null);
    setStore((prev) => deleteSet(prev, resolveCurriculum(prev, isAdmin), setId));
  };

  const { dragging, pointerPos, startDrag, consumeWasDragged } = useReorder(
    (dragged, over) => {
      setStore((prev) => {
        const current = resolveCurriculum(prev, isAdmin);
        return dragged.kind === 'topic'
          ? moveTopic(prev, current, dragged.id, over.id)
          : moveSet(prev, current, dragged.id, over.id);
      });
    },
    (dragged, clientX, clientY) => {
      if (dragged.kind === 'set' && isPointOverTrashZone(clientX, clientY)) {
        handleDeleteSet(dragged.id);
      }
    }
  );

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

  const handleDeleteTopic = (topicId: string) => {
    const doomedSetIds = new Set(
      curriculum.sets.filter((s) => s.topicId === topicId).map((s) => s.id)
    );
    if (openSetId && doomedSetIds.has(openSetId)) setOpenSetId(null);
    if (notesTarget?.kind === 'set' && doomedSetIds.has(notesTarget.id)) setNotesTarget(null);
    if (
      editing &&
      ((editing.kind === 'topic' && editing.id === topicId) ||
        (editing.kind === 'set' && doomedSetIds.has(editing.id)))
    ) {
      setEditing(null);
    }
    if (highlightedTopicId === topicId) setHighlightedTopicId(null);
    setStore((prev) => deleteTopic(prev, resolveCurriculum(prev, isAdmin), topicId));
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
  const notesAreaId: ReviewAreaId = area === 'all' ? 'MSTC' : area;

  return (
    <div className="w-full max-w-[1600px] mx-auto pb-16 space-y-4">
      {/* Header + Total probs per day badge + Color-Coded Area Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-arnie text-3xl font-bold" style={{ color: palette.text }}>
            Progress Checker
          </h1>
          <p className="text-sm mt-0.5" style={{ color: palette.muted }}>
            {overall.answered}/{overall.totalItems} solved · {overall.percent}% complete across{' '}
            {curriculum.topics.length} topic{curriculum.topics.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Restored Total probs per day badge */}
          <div
            className="inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5"
            style={{
              borderColor: `${palette.accent}66`,
              backgroundColor: palette.subtle,
            }}
          >
            <CalendarDays className="w-4 h-4 shrink-0" style={{ color: palette.accent }} aria-hidden />
            <span className="text-xs sm:text-sm font-bold" style={{ color: palette.muted }}>
              Total probs per day
            </span>
            <span
              className="font-tech-mono tabular-nums text-xl font-bold leading-none"
              style={{ color: palette.accent }}
            >
              {overall.todayTarget}
            </span>
            <span className="text-xs sm:text-sm" style={{ color: palette.muted }}>
              {totalPlannedTopics} topic{totalPlannedTopics === 1 ? '' : 's'}
            </span>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-xl border p-1"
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
      </div>

      {/* Restored Board Exam Banner */}
      <BoardExamBanner
        examDate={store.examDate}
        examDays={examDays}
        remainingItems={overall.remaining}
        clearingPace={examClearingPace}
        streak={dayStreak}
        palette={palette}
        onChange={(date) => setStore(setExamDate(store, date))}
      />

      {/* Restored 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          data-themed-card="true"
          className="rounded-2xl border p-4"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
        >
          <p className="text-[0.68rem] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
            Answered
          </p>
          <p className="font-tech-mono tabular-nums text-2xl font-bold mt-1" style={{ color: palette.text }}>
            {scopeStats.answered}
          </p>
          <p className="text-xs mt-0.5" style={{ color: palette.muted }}>
            of {scopeStats.totalItems} items
          </p>
        </div>

        <div
          data-themed-card="true"
          className="rounded-2xl border p-4"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
        >
          <p className="text-[0.68rem] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
            Remaining
          </p>
          <p className="font-tech-mono tabular-nums text-2xl font-bold mt-1" style={{ color: palette.text }}>
            {scopeStats.remaining}
          </p>
          <p className="text-xs mt-0.5" style={{ color: palette.muted }}>
            items left
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDueTodayOpen(true)}
          data-themed-card="true"
          data-testid="due-today-card"
          aria-haspopup="dialog"
          aria-expanded={dueTodayOpen}
          aria-label={`Due today: ${scopeStats.leftToday} left to stay on plan. View remaining probsets for today.`}
          className="rounded-2xl border p-4 text-left w-full transition-all hover:-translate-y-0.5 cursor-pointer group"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.68rem] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
              Due Today
            </p>
            <ChevronRight
              className="w-3.5 h-3.5 opacity-55 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0"
              style={{ color: palette.accent }}
              aria-hidden
            />
          </div>
          <p className="font-tech-mono tabular-nums text-2xl font-bold mt-1" style={{ color: palette.text }}>
            {scopeStats.leftToday}
          </p>
          <p className="text-xs mt-0.5" style={{ color: palette.muted }}>
            left to stay on plan
          </p>
        </button>

        <div
          data-themed-card="true"
          className="rounded-2xl border p-4"
          style={{ backgroundColor: palette.card, borderColor: palette.border }}
        >
          <p className="text-[0.68rem] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
            Flagged
          </p>
          <p className="font-tech-mono tabular-nums text-2xl font-bold mt-1" style={{ color: palette.text }}>
            {flaggedInScope}
          </p>
          <p className="text-xs font-tech-mono tabular-nums mt-0.5" style={{ color: palette.muted }}>
            {scopeStats.difficulties.easy}E · {scopeStats.difficulties.medium}M · {scopeStats.difficulties.hard}H
          </p>
        </div>
      </div>

      {/* Restored 3-Ring Overview Row */}
      <RingAnalyticsRow
        areaLabel={area === 'all' ? 'Overall progress' : 'Area progress'}
        answered={scopeStats.answered}
        remaining={scopeStats.remaining}
        percent={scopeStats.percent}
        topicsComplete={scopeStats.topicsComplete}
        topicsTotal={scopeStats.topicsTotal}
        totalItems={scopeStats.totalItems}
        difficulties={scopeStats.difficulties}
        onTrackCount={onTrackCount}
        behindCount={behindCount}
        noDeadlineCount={noDeadlineCount}
        accentColor={scopeBarColor}
        palette={palette}
      />

      {/* Daily Solved vs Supposed Trend Chart */}
      <DailyTrendChartCard trend={dailyTrend} area={area} palette={palette} />

      {/* Difficulty Breakdown (Hard - Easy) by Topic & Covered Subtopic */}
      <DifficultyFocusCard
        analytics={difficultyAnalytics}
        area={area}
        palette={palette}
        onSelectTopic={(topicId) => {
          const targetEl = document.querySelector<HTMLElement>(
            `[data-topic-id="${CSS.escape(topicId)}"]`
          );
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          setHighlightedTopicId(topicId);
        }}
      />

      {/* Restored Notes Banner */}
      <div
        data-themed-card="true"
        className="rounded-2xl border px-4 py-3 flex items-center justify-between gap-3"
        style={{ backgroundColor: palette.card, borderColor: palette.border }}
      >
        <div className="min-w-0">
          <p className="text-sm font-bold" style={{ color: palette.text }}>
            {area === 'all' ? 'Notes' : `${area} Notes`}
          </p>
          <p className="text-xs truncate" style={{ color: palette.muted }}>
            {notePreview(store.areaNotes?.[notesAreaId] ?? '') ||
              'Weak topics, review-centre schedule, anything worth remembering about this area.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNotesTarget({ kind: 'area', id: notesAreaId })}
          className="px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-bold cursor-pointer shrink-0"
          style={{ borderColor: palette.border, color: palette.accent }}
        >
          Open notes
        </button>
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
                    consumeWasDragged={consumeWasDragged}
                    setEditing={setEditing}
                    commitName={commitName}
                    setOpenSetId={setOpenSetId}
                    onSetContextMenu={(def, event) =>
                      setSetContextMenu({
                        def,
                        x: event.clientX,
                        y: event.clientY,
                      })
                    }
                    onDeadlineChange={(deadline) =>
                      setStore(setTopicDeadline(store, topic.id, deadline))
                    }
                    onAddSet={() => handleAddSet(topic.id)}
                    onDeleteTopic={() => handleDeleteTopic(topic.id)}
                    highlighted={highlightedTopicId === topic.id}
                    highlightedSetId={highlightedSetId}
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
          key={openDef.id}
          def={openDef}
          area={curriculum.topics.find((t) => t.id === openDef.topicId)?.area ?? 'MSTC'}
          store={store}
          ownerId={ownerId}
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

      {dueTodayOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Due today probsets"
            data-testid="due-today-modal"
            onClick={() => setDueTodayOpen(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 overflow-y-auto bg-black/65 backdrop-blur-sm animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[85vh] overflow-hidden my-auto rounded-2xl border shadow-2xl flex flex-col"
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              <div
                className="flex items-start justify-between gap-3 px-4 py-3.5 border-b shrink-0"
                style={{ borderColor: palette.border }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 shrink-0" style={{ color: palette.accent }} aria-hidden />
                    <h3 className="text-base font-bold truncate" style={{ color: palette.text }}>
                      Due Today — Probsets Left
                    </h3>
                    {area !== 'all' && (
                      <span
                        className="px-2 py-0.5 rounded text-[0.7rem] font-bold shrink-0"
                        style={{ backgroundColor: AREA_ACCENTS[area].bg, color: AREA_ACCENTS[area].ink }}
                      >
                        {area}
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: palette.muted }}>
                    {dueTodaySummary.entries.length > 0
                      ? `${dueTodaySummary.entries.length} probset${
                          dueTodaySummary.entries.length === 1 ? '' : 's'
                        } not yet answered for today · click to jump`
                      : dueTodaySummary.excludedByPriorityCount > 0
                      ? `All ${dueTodaySummary.excludedByPriorityCount} due-today probset${
                          dueTodaySummary.excludedByPriorityCount === 1 ? ' is' : 's are'
                        } shown in Priority Deadlines`
                      : 'All planned probsets are finished for today'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDueTodayOpen(false)}
                  aria-label="Close due today probsets"
                  className="p-1.5 rounded-lg cursor-pointer shrink-0 transition-opacity hover:opacity-80"
                  style={{ color: palette.muted }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {dueTodaySummary.entries.length === 0 ? (
                <div className="px-5 py-8 text-center space-y-1.5">
                  <p className="text-sm font-bold" style={{ color: palette.text }}>
                    {dueTodaySummary.excludedByPriorityCount > 0
                      ? 'Covered by Priority Deadlines'
                      : 'All caught up for today'}
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: palette.muted }}>
                    {dueTodaySummary.excludedByPriorityCount > 0
                      ? `The ${dueTodaySummary.excludedByPriorityCount} remaining probset${
                          dueTodaySummary.excludedByPriorityCount === 1 ? ' is' : 's are'
                        } already listed inside your Priority Deadlines bubble.`
                      : 'No probsets have remaining daily items right now. Set a deadline on any topic to plan daily items.'}
                  </p>
                </div>
              ) : (
                <div
                  className="overflow-y-auto divide-y flex-1"
                  style={{ borderColor: palette.border }}
                >
                  {dueTodaySummary.entries.map((entry) => {
                    const areaAccent = AREA_ACCENTS[entry.topic.area];
                    return (
                      <button
                        key={entry.set.id}
                        type="button"
                        onClick={() => handleJumpToProbset(entry.topic.id, entry.set.id)}
                        data-due-today-set-id={entry.set.id}
                        className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer hover:opacity-95"
                        style={{
                          borderColor: palette.border,
                          backgroundColor: 'transparent',
                        }}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="px-2 py-0.5 rounded text-[0.7rem] font-bold shrink-0"
                              style={{ backgroundColor: areaAccent.bg, color: areaAccent.ink }}
                            >
                              {entry.topic.area}
                            </span>
                            <span
                              className="text-sm font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {entry.set.label}
                            </span>
                          </div>
                          <p
                            className="text-xs truncate"
                            style={{ color: palette.muted }}
                          >
                            {entry.topic.name} ·{' '}
                            <span className="font-tech-mono tabular-nums">
                              {entry.setStats.answered}/{entry.setStats.total} items ({entry.setStats.remaining} left)
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right space-y-0.5">
                            <span
                              className="inline-block px-2 py-0.5 rounded-md font-tech-mono tabular-nums text-xs font-bold whitespace-nowrap"
                              style={{
                                backgroundColor: `${palette.accent}1a`,
                                color: palette.accent,
                              }}
                            >
                              {entry.topicStats.leftToday} left today
                            </span>
                            {entry.countdown && (
                              <p
                                className="font-tech-mono tabular-nums text-[0.68rem] whitespace-nowrap"
                                style={{ color: palette.muted }}
                              >
                                {entry.countdown.primaryLabel} · {entry.countdown.dateLabel}
                              </p>
                            )}
                          </div>
                          <ChevronRight className="w-4 h-4 shrink-0" style={{ color: palette.muted }} aria-hidden />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {dueTodaySummary.excludedByPriorityCount > 0 && dueTodaySummary.entries.length > 0 && (
                <div
                  className="px-4 py-2.5 border-t text-[0.72rem] shrink-0"
                  style={{
                    borderColor: palette.border,
                    backgroundColor: palette.subtle,
                    color: palette.muted,
                  }}
                >
                  Hiding {dueTodaySummary.excludedByPriorityCount} probset
                  {dueTodaySummary.excludedByPriorityCount === 1 ? '' : 's'} already shown in your Priority Deadlines bubble.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {setContextMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const isExcluded = isProbsetExcludedFromTrend(store, setContextMenu.def.id);
            const isConfirmingDelete = confirmDeleteSetId === setContextMenu.def.id;
            const menuWidth = 248;
            const menuHeight = 156;
            const left =
              typeof window !== 'undefined'
                ? Math.min(window.innerWidth - menuWidth - 8, Math.max(8, setContextMenu.x))
                : setContextMenu.x;
            const top =
              typeof window !== 'undefined'
                ? Math.min(window.innerHeight - menuHeight - 8, Math.max(8, setContextMenu.y))
                : setContextMenu.y;

            return (
              <div
                role="menu"
                aria-label={`Options for ${setContextMenu.def.label}`}
                data-testid="probset-context-menu"
                className="fixed z-[130] w-[248px] rounded-xl border shadow-2xl overflow-hidden py-1"
                style={{
                  left: `${left}px`,
                  top: `${top}px`,
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                  color: palette.text,
                }}
              >
                <div
                  className="px-3 py-1.5 border-b"
                  style={{ borderColor: palette.border }}
                >
                  <p className="text-xs font-bold truncate" style={{ color: palette.text }}>
                    {setContextMenu.def.label}
                  </p>
                  <p className="text-[0.68rem]" style={{ color: palette.muted }}>
                    {isExcluded
                      ? 'Hidden from trend line · totals kept'
                      : 'Included on daily trend line'}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="probset-trend-toggle"
                  onClick={() => {
                    setStore((prev) => toggleProbsetTrendExcluded(prev, setContextMenu.def.id));
                    setSetContextMenu(null);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors hover:opacity-90"
                  style={{
                    color: isExcluded ? '#16a34a' : palette.text,
                    backgroundColor: 'transparent',
                  }}
                >
                  {isExcluded ? (
                    <>
                      <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      <span>Include on trend line</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      <span>Remove from trend line</span>
                    </>
                  )}
                </button>

                <div className="my-1 border-t" style={{ borderColor: palette.border }} />

                {isConfirmingDelete ? (
                  <div className="px-2.5 py-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="probset-confirm-delete"
                      onClick={() => handleDeleteSet(setContextMenu.def.id)}
                      className="flex-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: '#e11d48' }}
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      <span>Confirm delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSetId(null)}
                      className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="probset-delete-option"
                    onClick={() => setConfirmDeleteSetId(setContextMenu.def.id)}
                    className="w-full px-3 py-2 text-left text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      color: '#f43f5e',
                      backgroundColor: 'transparent',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    <span>Delete probset</span>
                  </button>
                )}
              </div>
            );
          })(),
          document.body
        )}

      {dragging?.kind === 'set' &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const draggedDef = curriculum.sets.find((s) => s.id === dragging.id);
            const overTrash = pointerPos
              ? isPointOverTrashZone(pointerPos.x, pointerPos.y)
              : false;
            return (
              <>
                {pointerPos && draggedDef && !overTrash && (
                  <div
                    className="pointer-events-none fixed z-[145] -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-1.5 shadow-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap"
                    style={{
                      left: `${pointerPos.x}px`,
                      top: `${pointerPos.y - 28}px`,
                      backgroundColor: palette.card,
                      borderColor: palette.accent,
                      color: palette.text,
                    }}
                  >
                    <GripVertical className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    <span>{draggedDef.label}</span>
                  </div>
                )}

                <div
                  ref={trashZoneRef}
                  data-testid="probset-trash-dropzone"
                  data-over-trash={overTrash ? 'true' : 'false'}
                  className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-[140] rounded-2xl border-2 px-5 py-3 shadow-2xl flex items-center gap-2.5 transition-all duration-150"
                  style={{
                    backgroundColor: overTrash
                      ? '#e11d48'
                      : palette.isDark
                      ? 'rgba(15, 23, 42, 0.94)'
                      : 'rgba(255, 255, 255, 0.96)',
                    borderColor: overTrash ? '#fda4af' : '#f43f5e',
                    color: overTrash ? '#ffffff' : '#f43f5e',
                    transform: overTrash ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: overTrash
                        ? 'rgba(255, 255, 255, 0.2)'
                        : 'rgba(244, 63, 94, 0.14)',
                    }}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden />
                  </span>
                  <span className="text-sm font-bold">Delete</span>
                </div>
              </>
            );
          })(),
          document.body
        )}
    </div>
  );
}
