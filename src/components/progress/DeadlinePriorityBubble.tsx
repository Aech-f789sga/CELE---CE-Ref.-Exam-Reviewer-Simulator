import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronRight, ListTodo, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  PROGRESS_UPDATED_EVENT,
  computeTopicStats,
  loadProgress,
  resolveCurriculum,
  type ProgressStore,
  type ReviewTopic,
  type TopicStats,
} from '../../data/progressChecker';
import {
  AREA_ACCENTS,
  getDueTodayProbsets,
  getUpcomingDeadlines,
  getUrgentDeadlineTopics,
  isTopicDoneForToday,
  type DeadlineUrgencyKind,
} from '../../data/progressDashboard';

interface DeadlinePriorityBubbleProps {
  isOnProgressTab: boolean;
  onSelectTopic: (topic: ReviewTopic) => void;
  onSelectProbset?: (topicId: string, setId: string) => void;
}

const URGENCY_COLOR: Record<DeadlineUrgencyKind, { light: string; dark: string; bgLight: string; bgDark: string }> = {
  overdue: {
    light: '#b91c1c',
    dark: '#fca5a5',
    bgLight: 'rgba(220, 38, 38, 0.12)',
    bgDark: 'rgba(248, 113, 113, 0.18)',
  },
  due_today: {
    light: '#b91c1c',
    dark: '#fca5a5',
    bgLight: 'rgba(220, 38, 38, 0.12)',
    bgDark: 'rgba(248, 113, 113, 0.18)',
  },
  critical: {
    light: '#b45309',
    dark: '#fcd34d',
    bgLight: 'rgba(217, 119, 6, 0.14)',
    bgDark: 'rgba(251, 191, 36, 0.18)',
  },
  upcoming: {
    light: '#b45309',
    dark: '#fde68a',
    bgLight: 'rgba(217, 119, 6, 0.12)',
    bgDark: 'rgba(251, 191, 36, 0.14)',
  },
};

export function DeadlinePriorityBubble({
  isOnProgressTab,
  onSelectTopic,
  onSelectProbset,
}: DeadlinePriorityBubbleProps) {
  const { themeConfig } = useTheme();
  const { user, profile, isAdmin } = useAuth();
  const ownerId = profile?.uid || user?.uid || null;
  const isDark = themeConfig.category === 'dark';

  const [activePopover, setActivePopover] = useState<'priority' | 'dueToday' | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [store, setStore] = useState<ProgressStore>(() => loadProgress(ownerId));
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setStore(loadProgress(ownerId));
  }, [ownerId]);

  useEffect(() => {
    const onProgressUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ ownerId?: string | null; store?: ProgressStore }>).detail;
      if (detail && detail.store && (detail.ownerId ?? null) === ownerId) {
        setStore(detail.store);
      } else {
        setStore(loadProgress(ownerId));
      }
    };
    const onStorage = () => setStore(loadProgress(ownerId));
    window.addEventListener(PROGRESS_UPDATED_EVENT, onProgressUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PROGRESS_UPDATED_EVENT, onProgressUpdate);
      window.removeEventListener('storage', onStorage);
    };
  }, [ownerId]);

  // Tick every second while popover is open for live countdown; every 60s when collapsed
  useEffect(() => {
    setNow(new Date());
    const intervalMs = activePopover !== null ? 1000 : 60_000;
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [activePopover]);

  // Close on Escape or outside click
  useEffect(() => {
    if (!activePopover) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActivePopover(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setActivePopover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [activePopover]);

  const curriculum = useMemo(() => resolveCurriculum(store, isAdmin), [store, isAdmin]);

  const urgentTopics = useMemo(() => {
    const statsMap: Record<string, TopicStats> = {};
    for (const topic of curriculum.topics) {
      statsMap[topic.id] = computeTopicStats(topic.id, store, now, curriculum.sets);
    }
    return getUrgentDeadlineTopics(curriculum.topics, statsMap, 7, now);
  }, [curriculum, store, now]);

  /**
   * Nothing due this week is not the same as nothing to do. Fall back to the
   * nearest upcoming deadlines so the bubble keeps showing where the pressure
   * lands next instead of going blank.
   */
  const upcomingTopics = useMemo(() => {
    if (urgentTopics.length > 0) return [];
    const statsMap: Record<string, TopicStats> = {};
    for (const topic of curriculum.topics) {
      statsMap[topic.id] = computeTopicStats(topic.id, store, now, curriculum.sets);
    }
    return getUpcomingDeadlines(curriculum.topics, statsMap, 7, now);
  }, [curriculum, store, now, urgentTopics.length]);

  const dueTodaySummary = useMemo(
    () => getDueTodayProbsets(store, curriculum.topics, curriculum.sets, 'all', now),
    [store, curriculum, now]
  );

  const hasUrgent = urgentTopics.length > 0;
  const isFallback = !hasUrgent && upcomingTopics.length > 0;
  const shownTopics = hasUrgent ? urgentTopics : upcomingTopics;
  const hasItems = shownTopics.length > 0;
  const doneTodayCount = shownTopics.filter((item) => isTopicDoneForToday(item.stats)).length;
  const allDoneToday = hasItems && doneTodayCount === shownTopics.length;

  // The bubble belongs to the Progress Checker and nowhere else. An earlier
  // version let it follow the learner whenever a deadline was inside the week,
  // which turned a panel readout into something that sat over every screen —
  // it is not a notification, and the deadline panel it summarises is one tab
  // away. Nothing about the data changes this: off the tab, render nothing.
  if (!isOnProgressTab) {
    return null;
  }

  const nearest = shownTopics[0] ?? null;
  const topUrgency = hasUrgent && nearest ? URGENCY_COLOR[nearest.countdown.urgency] : null;
  const avoidThemeOverlay =
    themeConfig.id === 'particle_flow' ||
    themeConfig.id === 'cyberdeck_2077' ||
    themeConfig.id === 'minecraft';

  const doneText = isDark ? '#34d399' : '#047857';
  const doneBg = 'rgba(16, 185, 129, 0.16)';

  const bubbleBg =
    hasUrgent && topUrgency
      ? isDark
        ? themeConfig.bgCard
        : themeConfig.bgCard
      : themeConfig.bgCard;

  const bubbleBorder = allDoneToday
    ? doneText
    : hasUrgent && topUrgency
    ? isDark
      ? topUrgency.dark
      : topUrgency.light
    : themeConfig.border;

  const bubbleCountColor = allDoneToday
    ? doneText
    : hasUrgent && topUrgency
    ? isDark
      ? topUrgency.dark
      : topUrgency.light
    : themeConfig.textMuted;

  const bubbleCountBg = allDoneToday
    ? doneBg
    : hasUrgent && topUrgency
    ? isDark
      ? topUrgency.bgDark
      : topUrgency.bgLight
    : themeConfig.bgCardSubtle;

  const dueTodayCount = dueTodaySummary.entries.length;
  const dueTodayCovered = dueTodayCount === 0 && dueTodaySummary.excludedByPriorityCount > 0;
  const dueTodayBorder = dueTodayCovered
    ? doneText
    : dueTodayCount > 0
    ? themeConfig.accent
    : themeConfig.border;
  const dueTodayBadgeColor = dueTodayCovered
    ? doneText
    : dueTodayCount > 0
    ? themeConfig.accent
    : themeConfig.textMuted;
  const dueTodayBadgeBg = dueTodayCovered
    ? doneBg
    : dueTodayCount > 0
    ? `${themeConfig.accent}1f`
    : themeConfig.bgCardSubtle;

  return (
    <div
      ref={containerRef}
      className={`fixed right-5 z-40 flex flex-col items-end gap-2 ${
        avoidThemeOverlay ? 'bottom-20' : 'bottom-5'
      }`}
    >
      {activePopover === 'priority' && (
        <div
          role="dialog"
          aria-label="Priority deadlines within 7 days"
          data-testid="priority-deadline-popover"
          className="w-[min(92vw,372px)] rounded-2xl border shadow-2xl overflow-hidden"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: themeConfig.border,
          }}
        >
          <div
            className="flex items-start justify-between gap-3 px-4 py-3 border-b"
            style={{ borderColor: themeConfig.border }}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                Priority Deadlines
              </p>
              <p className="text-xs" style={{ color: themeConfig.textMuted }}>
                {hasUrgent
                  ? `${urgentTopics.length} topic${urgentTopics.length === 1 ? '' : 's'} due within 7 days${
                      doneTodayCount > 0 ? ` · ${doneTodayCount} done for the day` : ' · click to jump'
                    }`
                  : isFallback
                  ? `Nothing due in 7 days · ${
                      doneTodayCount > 0 ? `${doneTodayCount} done for the day` : 'nearest deadlines next'
                    }`
                  : 'No deadlines set yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close priority deadlines"
              className="p-1.5 rounded-lg cursor-pointer shrink-0 transition-colors"
              style={{ color: themeConfig.textMuted }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!hasItems ? (
            <div className="px-4 py-6 text-center space-y-1">
              <p className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                No deadlines set
              </p>
              <p className="text-xs leading-relaxed" style={{ color: themeConfig.textMuted }}>
                Set a deadline on any topic to see its countdown and jump straight to it here.
              </p>
            </div>
          ) : (
            <div
              className="max-h-[58vh] overflow-y-auto divide-y"
              style={{ borderColor: themeConfig.border }}
            >
              {shownTopics.map((item) => {
                const areaAccent = AREA_ACCENTS[item.topic.area];
                const uStyle = URGENCY_COLOR[item.countdown.urgency];
                const uText = isDark ? uStyle.dark : uStyle.light;
                const uBg = isDark ? uStyle.bgDark : uStyle.bgLight;
                const isHovered = hoveredId === item.topic.id;
                const dailyGoal = item.stats.todayTarget ?? item.stats.perDay ?? 0;
                const doneForToday = isTopicDoneForToday(item.stats);
                const leftToday = item.stats.leftToday ?? 0;
                return (
                  <button
                    key={item.topic.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(item.topic.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      setHoveredId(null);
                      setActivePopover(null);
                      onSelectTopic(item.topic);
                    }}
                    className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isHovered ? themeConfig.bgCardSubtle : 'transparent',
                      borderColor: themeConfig.border,
                    }}
                    data-priority-topic-id={item.topic.id}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-2 py-0.5 rounded text-[0.7rem] font-bold shrink-0"
                          style={{ backgroundColor: areaAccent.bg, color: areaAccent.ink }}
                        >
                          {item.topic.area}
                        </span>
                        <span
                          className="text-sm font-bold truncate"
                          style={{ color: themeConfig.textPrimary }}
                        >
                          {item.topic.name}
                        </span>
                      </div>
                      <p
                        className="text-xs font-tech-mono tabular-nums truncate"
                        style={{ color: themeConfig.textMuted }}
                      >
                        {item.stats.totalItems > 0
                          ? `${item.stats.answered}/${item.stats.totalItems} items · ${dailyGoal}/day · ${item.countdown.dateLabel}`
                          : `Set items · ${item.countdown.dateLabel}`}
                      </p>
                      {item.stats.totalItems > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {doneForToday ? (
                            <span
                              data-priority-done-today="true"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.68rem] font-bold"
                              style={{ backgroundColor: doneBg, color: doneText }}
                            >
                              <Check className="w-3 h-3 shrink-0" aria-hidden />
                              Done for the day
                            </span>
                          ) : (
                            <span
                              className="text-[0.68rem] font-tech-mono tabular-nums font-semibold"
                              style={{ color: themeConfig.textMuted }}
                            >
                              {leftToday} left today
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <span
                        className="inline-block px-2 py-0.5 rounded-md font-tech-mono tabular-nums text-xs font-bold whitespace-nowrap"
                        style={{ backgroundColor: uBg, color: uText }}
                      >
                        {item.countdown.primaryLabel}
                      </span>
                      <p
                        className="font-tech-mono tabular-nums text-[0.7rem] whitespace-nowrap"
                        style={{ color: themeConfig.textMuted }}
                      >
                        {item.countdown.liveDetail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activePopover === 'dueToday' && (
        <div
          role="dialog"
          aria-label="Due today probsets"
          data-testid="due-today-popover"
          className="w-[min(92vw,396px)] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
          style={{
            backgroundColor: themeConfig.bgCard,
            borderColor: themeConfig.border,
            color: themeConfig.textPrimary,
          }}
        >
          <div
            className="flex items-start justify-between gap-3 px-4 py-3 border-b shrink-0"
            style={{ borderColor: themeConfig.border }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 shrink-0" style={{ color: themeConfig.accent }} aria-hidden />
                <p className="text-sm font-bold truncate" style={{ color: themeConfig.textPrimary }}>
                  Due Today — Probsets Left
                </p>
              </div>
              <p className="text-xs mt-0.5" style={{ color: themeConfig.textMuted }}>
                {dueTodayCount > 0
                  ? `${dueTodayCount} probset${dueTodayCount === 1 ? '' : 's'} not yet answered for today · click to jump`
                  : dueTodayCovered
                  ? `All ${dueTodaySummary.excludedByPriorityCount} due-today probset${
                      dueTodaySummary.excludedByPriorityCount === 1 ? ' is' : 's are'
                    } shown in Priority Deadlines`
                  : 'All planned probsets are finished for today'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              aria-label="Close due today probsets"
              className="p-1.5 rounded-lg cursor-pointer shrink-0 transition-opacity hover:opacity-80"
              style={{ color: themeConfig.textMuted }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {dueTodayCount === 0 ? (
            <div className="px-4 py-6 text-center space-y-1">
              <p className="text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
                {dueTodayCovered ? 'Covered by Priority Deadlines' : 'All caught up for today'}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: themeConfig.textMuted }}>
                {dueTodayCovered
                  ? `The ${dueTodaySummary.excludedByPriorityCount} remaining probset${
                      dueTodaySummary.excludedByPriorityCount === 1 ? ' is' : 's are'
                    } already listed inside your Priority Deadlines bubble.`
                  : 'No probsets have remaining daily items right now. Set a deadline on any topic to plan daily items.'}
              </p>
            </div>
          ) : (
            <div
              className="max-h-[58vh] overflow-y-auto divide-y"
              style={{ borderColor: themeConfig.border }}
            >
              {dueTodaySummary.entries.map((entry) => {
                const areaAccent = AREA_ACCENTS[entry.topic.area];
                const isHovered = hoveredId === entry.set.id;
                return (
                  <button
                    key={entry.set.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(entry.set.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      setHoveredId(null);
                      setActivePopover(null);
                      if (onSelectProbset) {
                        onSelectProbset(entry.topic.id, entry.set.id);
                      } else {
                        onSelectTopic(entry.topic);
                      }
                    }}
                    data-due-today-set-id={entry.set.id}
                    className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    style={{
                      borderColor: themeConfig.border,
                      backgroundColor: isHovered ? themeConfig.bgCardSubtle : 'transparent',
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
                          style={{ color: themeConfig.textPrimary }}
                        >
                          {entry.set.label}
                        </span>
                      </div>
                      <p
                        className="text-xs truncate"
                        style={{ color: themeConfig.textMuted }}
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
                            backgroundColor: `${themeConfig.accent}1a`,
                            color: themeConfig.accent,
                          }}
                        >
                          {entry.topicStats.leftToday} left today
                        </span>
                        {entry.countdown && (
                          <p
                            className="font-tech-mono tabular-nums text-[0.68rem] whitespace-nowrap"
                            style={{ color: themeConfig.textMuted }}
                          >
                            {entry.countdown.primaryLabel} · {entry.countdown.dateLabel}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 shrink-0" style={{ color: themeConfig.textMuted }} aria-hidden />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {dueTodaySummary.excludedByPriorityCount > 0 && dueTodayCount > 0 && (
            <div
              className="px-4 py-2.5 border-t text-[0.72rem] shrink-0"
              style={{
                borderColor: themeConfig.border,
                backgroundColor: themeConfig.bgCardSubtle,
                color: themeConfig.textMuted,
              }}
            >
              Hiding {dueTodaySummary.excludedByPriorityCount} probset
              {dueTodaySummary.excludedByPriorityCount === 1 ? '' : 's'} already shown in your Priority Deadlines bubble.
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setActivePopover((prev) => (prev === 'priority' ? null : 'priority'))}
        data-testid="priority-deadline-bubble"
        aria-expanded={activePopover === 'priority'}
        aria-label={
          hasItems && nearest
            ? `Priority deadlines: ${
                hasUrgent
                  ? `${urgentTopics.length} topics within 7 days`
                  : 'nothing within 7 days, nearest upcoming'
              }, nearest ${nearest.topic.name} (${nearest.countdown.primaryLabel})`
            : 'Priority deadlines: no deadlines set'
        }
        className="inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2.5 shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        style={{
          backgroundColor: bubbleBg,
          borderColor: bubbleBorder,
          color: themeConfig.textPrimary,
        }}
      >
        <CalendarDays
          className="w-4 h-4 shrink-0"
          style={{ color: bubbleCountColor }}
          aria-hidden
        />
        <span className="text-xs sm:text-sm font-bold">
          {hasItems && nearest
            ? hasUrgent
              ? nearest.countdown.primaryLabel
              : `Next ${nearest.countdown.primaryLabel}`
            : '7-day priority'}
        </span>
        {allDoneToday && (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[0.68rem] font-bold"
            style={{ backgroundColor: doneBg, color: doneText }}
          >
            <Check className="w-3 h-3 shrink-0" aria-hidden />
            Done
          </span>
        )}
        <span
          className="min-w-6 h-6 px-1.5 rounded-full inline-flex items-center justify-center font-tech-mono tabular-nums text-xs font-bold"
          style={{
            backgroundColor: bubbleCountBg,
            color: bubbleCountColor,
          }}
        >
          {shownTopics.length}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActivePopover((prev) => (prev === 'dueToday' ? null : 'dueToday'))}
        data-testid="due-today-bubble"
        aria-expanded={activePopover === 'dueToday'}
        aria-label={
          dueTodayCount > 0
            ? `Due today: ${dueTodayCount} probsets left`
            : dueTodayCovered
            ? 'Due today: covered by priority deadlines'
            : 'Due today: 0 probsets left'
        }
        className="inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2.5 shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: dueTodayBorder,
          color: themeConfig.textPrimary,
        }}
      >
        <ListTodo
          className="w-4 h-4 shrink-0"
          style={{ color: dueTodayBadgeColor }}
          aria-hidden
        />
        <span className="text-xs sm:text-sm font-bold">Due today</span>
        {dueTodayCovered && (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[0.68rem] font-bold"
            style={{ backgroundColor: doneBg, color: doneText }}
          >
            <Check className="w-3 h-3 shrink-0" aria-hidden />
            Done
          </span>
        )}
        <span
          className="min-w-6 h-6 px-1.5 rounded-full inline-flex items-center justify-center font-tech-mono tabular-nums text-xs font-bold"
          style={{
            backgroundColor: dueTodayBadgeBg,
            color: dueTodayBadgeColor,
          }}
        >
          {dueTodayCount}
        </span>
      </button>
    </div>
  );
}
