/**
 * Progress Checker — the review-centre checklist, on screen.
 *
 * The whole point is one question: "am I keeping up?" Everything here serves
 * that. Percent complete alone cannot answer it, so each topic also carries the
 * days left, the items still to do, and the number to do per day to land the
 * deadline. The pace line says ahead or behind in items, which is the only
 * phrasing that tells a reviewee what to do tonight.
 *
 * Text is kept to labels and numbers. The screen is read in a hurry, between
 * problems, and a paragraph explaining a progress bar is a paragraph nobody
 * reads twice.
 *
 * Colours come from the active theme rather than Tailwind's slate scale, so the
 * panel still reads correctly under the light themes, Aurora and Terrarium.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  DIFFICULTIES,
  PROBLEM_SETS,
  REVIEW_AREAS,
  REVIEW_TOPICS,
  computeOverall,
  computeTopicStats,
  loadProgress,
  saveProgress,
  setItemCount,
  setItemDifficulty,
  setTopicDeadline,
  setProgressFor,
  setsForTopic,
  toggleAnswered,
  todayKey,
  topicsForArea,
  type Difficulty,
  type ProblemSetDef,
  type ProgressStore,
  type ReviewAreaId,
} from '../data/progressChecker';

/** Semantic, and legible on both light and dark themes. */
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

type MarkMode = 'answer' | Difficulty;

function Stat({
  label,
  value,
  hint,
  accent,
  colors,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  colors: { text: string; muted: string; card: string; border: string };
}) {
  return (
    <div
      className="rounded-2xl border px-3.5 py-3"
      style={{
        backgroundColor: accent ? 'rgba(245, 158, 11, 0.10)' : colors.card,
        borderColor: accent ? 'rgba(245, 158, 11, 0.45)' : colors.border,
      }}
    >
      <p className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: colors.muted }}>
        {label}
      </p>
      <p
        className="font-tech-mono tabular-nums text-lg font-bold leading-tight mt-0.5"
        style={{ color: colors.text }}
      >
        {value}
      </p>
      {hint && (
        <p className="text-[10px] mt-0.5" style={{ color: colors.muted }}>
          {hint}
        </p>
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

export function ProgressChecker() {
  const { themeConfig } = useTheme();
  const { user, profile } = useAuth();
  const ownerId = profile?.uid || user?.uid || null;

  const [store, setStore] = useState<ProgressStore>(() => loadProgress(ownerId));
  const [area, setArea] = useState<ReviewAreaId | 'all'>('all');
  const [openTopic, setOpenTopic] = useState<string | null>(null);
  const [markMode, setMarkMode] = useState<MarkMode>('answer');

  /*
   * Load on identity change, save on every other change. Without the guard the
   * save effect would fire on the same render that the identity changed, and
   * write the previous visitor's ledger into the newly signed-in account.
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

  const colors = {
    text: themeConfig.textPrimary,
    muted: themeConfig.textMuted,
    card: themeConfig.bgCard,
    subtle: themeConfig.bgCardSubtle,
    border: themeConfig.border,
    accent: themeConfig.accent,
    accentText: themeConfig.accentText,
    track: themeConfig.border,
  };

  const visibleTopics = useMemo(() => topicsForArea(area), [area]);
  const overall = useMemo(() => computeOverall(store), [store]);
  const today = todayKey();

  const update = (next: ProgressStore) => setStore(next);

  const applyItem = (def: ProblemSetDef, item: number) => {
    if (markMode === 'answer') {
      update(toggleAnswered(store, def, item));
      return;
    }
    const current = setProgressFor(store, def).difficulty[item];
    // Tapping the same flag twice clears it, so a mis-tap is one tap to undo.
    update(setItemDifficulty(store, def, item, current === markMode ? null : markMode));
  };

  const flaggedTotal = overall.difficulties.easy + overall.difficulties.medium + overall.difficulties.hard;

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-arnie text-xl font-bold" style={{ color: colors.text }}>
            Progress Checker
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: colors.muted }}>
            {REVIEW_TOPICS.length} topics · {PROBLEM_SETS.length} problem sets
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border p-1" style={{ borderColor: colors.border }}>
          {(['all', ...REVIEW_AREAS.map((a) => a.id)] as const).map((id) => {
            const active = area === id;
            const label = id === 'all' ? 'All' : id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setArea(id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? colors.accent : 'transparent',
                  color: active ? colors.accentText : colors.muted,
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Stat
          label="Answered"
          value={`${overall.answered}`}
          hint={`of ${overall.totalItems} items`}
          colors={colors}
        />
        <Stat label="Remaining" value={`${overall.remaining}`} hint="items left" colors={colors} />
        <Stat
          label="Due today"
          value={`${overall.dueToday}`}
          hint={overall.topicsOverdue > 0 ? `${overall.topicsOverdue} overdue` : 'to stay on plan'}
          accent={overall.topicsOverdue > 0}
          colors={colors}
        />
        <Stat
          label="Complete"
          value={`${overall.percent}%`}
          hint={`${overall.topicsComplete}/${overall.topicsTotal} topics done`}
          colors={colors}
        />
      </div>

      {/* Difficulty mix — one line, three counts. */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border px-4 py-2.5" style={{ borderColor: colors.border, backgroundColor: colors.card }}>
        <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: colors.muted }}>
          Flagged
        </span>
        {DIFFICULTIES.map((level) => (
          <span key={level} className="flex items-center gap-1.5 text-[11px]" style={{ color: colors.text }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: DIFFICULTY_COLOR[level] }} />
            <span className="font-tech-mono tabular-nums font-bold">{overall.difficulties[level]}</span>
            <span style={{ color: colors.muted }}>{DIFFICULTY_LABEL[level]}</span>
          </span>
        ))}
        {flaggedTotal === 0 && (
          <span className="text-[11px]" style={{ color: colors.muted }}>
            No items flagged yet
          </span>
        )}
      </div>

      {/* Mark mode */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px]" style={{ color: colors.muted }}>
          Tap sets:
        </span>
        {(['answer', ...DIFFICULTIES] as MarkMode[]).map((mode) => {
          const active = markMode === mode;
          const dot = mode === 'answer' ? colors.accent : DIFFICULTY_COLOR[mode];
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setMarkMode(mode)}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer"
              style={{
                borderColor: active ? dot : colors.border,
                backgroundColor: active ? `${dot}22` : 'transparent',
                color: active ? colors.text : colors.muted,
              }}
            >
              {mode === 'answer' ? 'Answered' : DIFFICULTY_LABEL[mode]}
            </button>
          );
        })}
      </div>

      {/* Topics */}
      <div className="space-y-2">
        {visibleTopics.map((topic) => {
          const stats = computeTopicStats(topic.id, store);
          const open = openTopic === topic.id;
          const areaMeta = REVIEW_AREAS.find((a) => a.id === topic.area);
          const behind = stats.paceDelta !== null && stats.paceDelta < 0;

          return (
            <div
              key={topic.id}
              className="rounded-2xl border overflow-hidden"
              style={{ borderColor: open ? colors.accent : colors.border, backgroundColor: colors.card }}
            >
              <button
                type="button"
                onClick={() => setOpenTopic(open ? null : topic.id)}
                className="w-full text-left px-4 py-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-[13px] font-bold truncate" style={{ color: colors.text }}>
                        {topic.name}
                      </span>
                      <span className="text-[9px] font-mono uppercase tracking-wider" style={{ color: colors.muted }}>
                        {areaMeta?.short}
                      </span>
                      {stats.isComplete && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                          DONE
                        </span>
                      )}
                      {stats.isOverdue && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: 'rgba(244,63,94,0.15)', color: '#f43f5e' }}>
                          OVERDUE
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Bar percent={stats.percent} color={colors.accent} track={colors.track} />
                      <span className="font-tech-mono tabular-nums text-[10px] shrink-0" style={{ color: colors.muted }}>
                        {stats.answered}/{stats.totalItems}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {stats.deadline ? (
                      <>
                        <p className="font-tech-mono tabular-nums text-[11px] font-bold" style={{ color: stats.isOverdue ? '#f43f5e' : colors.text }}>
                          {stats.daysLeft !== null && stats.daysLeft > 0
                            ? `${stats.daysLeft}d left`
                            : stats.daysLeft === 0
                            ? 'today'
                            : `${Math.abs(stats.daysLeft ?? 0)}d late`}
                        </p>
                        <p className="text-[10px]" style={{ color: behind ? '#f43f5e' : colors.muted }}>
                          {stats.perDay === 0 ? 'done' : `${stats.perDay}/day`}
                        </p>
                      </>
                    ) : (
                      <p className="text-[10px]" style={{ color: colors.muted }}>
                        no deadline
                      </p>
                    )}
                  </div>
                </div>
              </button>

              {open && (
                <div className="px-4 pb-4 space-y-3" style={{ borderTop: `1px solid ${colors.border}` }}>
                  {/* Deadline */}
                  <div className="flex flex-wrap items-center gap-2 pt-3">
                    <label className="text-[11px] font-semibold" style={{ color: colors.muted }}>
                      Finish all by
                    </label>
                    <input
                      type="date"
                      value={stats.deadline ?? ''}
                      min={today}
                      onChange={(e) => update(setTopicDeadline(store, topic.id, e.target.value || null))}
                      className="px-2 py-1 rounded-lg border text-[11px] font-mono"
                      style={{ borderColor: colors.border, backgroundColor: colors.subtle, color: colors.text }}
                    />
                    {stats.deadline && (
                      <button
                        type="button"
                        onClick={() => update(setTopicDeadline(store, topic.id, null))}
                        className="text-[11px] underline cursor-pointer"
                        style={{ color: colors.muted }}
                      >
                        clear
                      </button>
                    )}
                    {stats.paceDelta !== null && (
                      <span className="text-[11px] font-semibold" style={{ color: stats.paceDelta >= 0 ? '#10b981' : '#f43f5e' }}>
                        {stats.paceDelta >= 0 ? `${stats.paceDelta} ahead` : `${Math.abs(stats.paceDelta)} behind`}
                      </span>
                    )}
                  </div>

                  {/* Sets */}
                  {setsForTopic(topic.id).map((def) => {
                    const set = setProgressFor(store, def);
                    const done = set.answered.filter((n) => n <= set.itemCount).length;
                    return (
                      <div key={def.id} className="rounded-xl border p-3" style={{ borderColor: colors.border, backgroundColor: colors.subtle }}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[12px] font-bold" style={{ color: colors.text }}>
                              {def.label}
                            </p>
                            {def.code && (
                              <p className="font-mono text-[10px]" style={{ color: colors.muted }}>
                                PW: {def.code}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px]" style={{ color: colors.muted }}>
                              items
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={set.itemCount}
                              onChange={(e) => update(setItemCount(store, def, Number(e.target.value)))}
                              className="w-16 px-2 py-1 rounded-lg border font-mono tabular-nums text-[11px] text-center"
                              style={{ borderColor: colors.border, backgroundColor: colors.card, color: colors.text }}
                            />
                            <span className="font-tech-mono tabular-nums text-[11px] font-bold" style={{ color: done === set.itemCount ? '#10b981' : colors.muted }}>
                              {done}/{set.itemCount}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {Array.from({ length: set.itemCount }, (_, i) => i + 1).map((item) => {
                            const answered = set.answered.includes(item);
                            const level = set.difficulty[item];
                            const borderColor = level ? DIFFICULTY_COLOR[level] : answered ? colors.accent : colors.border;
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => applyItem(def, item)}
                                title={level ? `${DIFFICULTY_LABEL[level]}${answered ? ' · answered' : ''}` : undefined}
                                className="w-8 h-8 rounded-lg border font-mono tabular-nums text-[10px] transition-colors cursor-pointer"
                                style={{
                                  borderColor,
                                  backgroundColor: answered ? `${colors.accent}26` : 'transparent',
                                  color: answered ? colors.text : colors.muted,
                                  borderWidth: level ? 2 : 1,
                                }}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: colors.muted }}>
                            {set.itemCount - done} left
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const cleared: ProgressStore = {
                                ...store,
                                sets: {
                                  ...store.sets,
                                  [def.id]: { itemCount: set.itemCount, answered: [], difficulty: {} },
                                },
                              };
                              update(cleared);
                            }}
                            className="text-[10px] underline cursor-pointer"
                            style={{ color: colors.muted }}
                          >
                            clear set
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* By area */}
      <div className="rounded-2xl border p-4 space-y-3" style={{ borderColor: colors.border, backgroundColor: colors.card }}>
        <p className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: colors.muted }}>
          By area
        </p>
        {REVIEW_AREAS.map((a) => {
          const ids = REVIEW_TOPICS.filter((t) => t.area === a.id).map((t) => t.id);
          const stats = computeOverall(store, ids);
          return (
            <div key={a.id}>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-semibold truncate" style={{ color: colors.text }}>
                  {a.name}
                </span>
                <span className="font-tech-mono tabular-nums text-[10px] shrink-0" style={{ color: colors.muted }}>
                  {stats.answered}/{stats.totalItems} · {stats.percent}%
                </span>
              </div>
              <Bar percent={stats.percent} color={colors.accent} track={colors.track} height={5} />
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-center" style={{ color: colors.muted }}>
        Saved on this device
        {ownerId ? ' to your account' : ''}. Days left count from today to the deadline you set.
      </p>
    </div>
  );
}
