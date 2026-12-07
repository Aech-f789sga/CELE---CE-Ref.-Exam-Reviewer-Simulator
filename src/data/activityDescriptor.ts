import type { ExamMode, ExamMonth, ReferenceSource, SubjectArea } from '../types/exam';
import { formatFeatureLabel } from './multiplayerStats';
import { TOPIC_SUBJECTS, topicDefById } from './topicBanks';

export interface PresenceExamDetails {
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  source?: ReferenceSource;
  examMode?: ExamMode;
  isTopicDrill?: boolean;
  topicIds?: string[];
  topicNames?: string[];
  questionCount?: number;
}

export interface ActivityDescriptorInput {
  currentTab: string;
  isExamRunning: boolean;
  isExamFinished: boolean;
  isTopicDrillExam: boolean;
  topicIds?: string[];
  questionCount?: number;
  examDetails?: {
    subject: SubjectArea;
    year: number;
    month: ExamMonth;
    source?: ReferenceSource;
    examMode?: ExamMode;
  };
  isThemeModalOpen?: boolean;
  isContactAdminOpen?: boolean;
  isTopicModalOpen?: boolean;
  subFeatureDetail?: string;
}

export interface ActivityDescriptor {
  featureId: string;
  featureLabel: string;
  presenceTitle: string;
  detailText?: string;
  sessionKey: string;
  resolvedTopicIds?: string[];
  resolvedTopicNames?: string[];
}

export interface PresenceLikeForDisplay {
  currentTab?: string;
  currentFeature?: string;
  currentFeatureDetail?: string | null;
  examDetails?: PresenceExamDetails | null;
}

const SHORT_MONTH: Record<ExamMonth, string> = {
  March: 'Mar',
  April: 'Apr',
  May: 'May',
  October: 'Oct',
  November: 'Nov',
};

function clip(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function topicSubjectLabel(subjectId: string): string {
  return TOPIC_SUBJECTS.find((s) => s.id === subjectId)?.name ?? subjectId;
}

function resolveTopicNames(topicIds: readonly string[]): {
  uniqueIds: string[];
  names: string[];
  subjectGroups: string[];
} {
  const uniqueIds = Array.from(new Set(topicIds.filter((id) => typeof id === 'string' && id.trim().length > 0)));
  const names: string[] = [];
  const groups = new Set<string>();

  for (const id of uniqueIds) {
    const def = topicDefById(id);
    if (def) {
      names.push(def.name);
      groups.add(topicSubjectLabel(def.subject));
    } else {
      names.push(id);
    }
  }

  return {
    uniqueIds,
    names,
    subjectGroups: Array.from(groups),
  };
}

function summarizeTopics(names: readonly string[]): string {
  if (names.length === 0) return 'Custom Topic Draw';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]}, ${names[1]}`;
  return `${names[0]}, ${names[1]} +${names.length - 2} more`;
}

function formatModeLabel(source: ReferenceSource, examMode?: ExamMode): string {
  if (examMode === 'non_interactive') return 'Official Simulation';
  if (source === 'Besavilla') return 'Solved Problems';
  return 'Interactive Study';
}

export function describeUserActivity(input: ActivityDescriptorInput): ActivityDescriptor {
  if (input.isThemeModalOpen) {
    return {
      featureId: 'theme_customizer',
      featureLabel: formatFeatureLabel('theme_customizer'),
      presenceTitle: 'Theme Customizer',
      detailText: 'Adjusting portal theme & typography',
      sessionKey: 'theme_customizer',
    };
  }

  if (input.isContactAdminOpen) {
    return {
      featureId: 'contact_admin',
      featureLabel: formatFeatureLabel('contact_admin'),
      presenceTitle: 'Message Admin & Support',
      detailText: 'Viewing admin messages / support inbox',
      sessionKey: 'contact_admin',
    };
  }

  const countLabel =
    typeof input.questionCount === 'number' && input.questionCount > 0
      ? `${input.questionCount} items`
      : undefined;

  if (input.isExamRunning) {
    if (input.isTopicDrillExam) {
      const { uniqueIds, names, subjectGroups } = resolveTopicNames(input.topicIds ?? []);
      const shortTopics = summarizeTopics(names);
      const fullTopics = names.length > 0 ? names.join(', ') : 'Custom Topic Draw';
      const groupPrefix =
        subjectGroups.length === 1
          ? subjectGroups[0]
          : subjectGroups.length > 1
          ? `${subjectGroups.length} subject areas`
          : undefined;
      const modeLabel =
        input.examDetails?.examMode === 'non_interactive' ? 'Official Simulation' : 'Interactive Study';

      return {
        featureId: 'exam_by_topics',
        featureLabel: 'By Topics Drill',
        presenceTitle: clip(`By Topics: ${shortTopics}`, 120),
        detailText: clip(
          ['By Topics', groupPrefix, fullTopics, countLabel, modeLabel].filter(Boolean).join(' · '),
          220
        ),
        sessionKey: `exam_by_topics:${uniqueIds.join(',')}:${input.questionCount ?? 0}`,
        resolvedTopicIds: uniqueIds,
        resolvedTopicNames: names,
      };
    }

    const subject = input.examDetails?.subject ?? 'MSTC';
    const source: ReferenceSource = input.examDetails?.source ?? 'Gillesania';
    const year = input.examDetails?.year;
    const month = input.examDetails?.month;
    const shortMonth = month ? SHORT_MONTH[month] ?? month.slice(0, 3) : '';
    const shortDate = [shortMonth, year].filter(Boolean).join(' ');
    const fullDate = [month, year].filter(Boolean).join(' ');
    const modeLabel = formatModeLabel(source, input.examDetails?.examMode);

    return {
      featureId: `exam_${subject}`,
      featureLabel: formatFeatureLabel(`exam_${subject}`),
      presenceTitle: clip(
        `Sitting: ${subject} — ${source}${shortDate ? ` (${shortDate})` : ''}`,
        120
      ),
      detailText: clip(
        [`Book: ${source}`, fullDate, modeLabel, countLabel].filter(Boolean).join(' · '),
        220
      ),
      sessionKey: `exam_${subject}:${source}:${year ?? ''}:${month ?? ''}:${input.examDetails?.examMode ?? 'interactive'}`,
    };
  }

  if (input.isExamFinished) {
    if (input.isTopicDrillExam) {
      const { names } = resolveTopicNames(input.topicIds ?? []);
      const shortTopics = summarizeTopics(names);
      const fullTopics = names.length > 0 ? names.join(', ') : 'Topic Drill';
      return {
        featureId: 'exam_results',
        featureLabel: 'Exam Results',
        presenceTitle: clip(`Exam Results — By Topics (${shortTopics})`, 120),
        detailText: clip([`By Topics: ${fullTopics}`, countLabel].filter(Boolean).join(' · '), 220),
        sessionKey: 'exam_results:by_topics',
      };
    }

    const subject = input.examDetails?.subject ?? 'MSTC';
    const source: ReferenceSource = input.examDetails?.source ?? 'Gillesania';
    const year = input.examDetails?.year;
    const month = input.examDetails?.month;
    const shortMonth = month ? SHORT_MONTH[month] ?? month.slice(0, 3) : '';
    const shortDate = [shortMonth, year].filter(Boolean).join(' ');
    const fullDate = [month, year].filter(Boolean).join(' ');

    return {
      featureId: 'exam_results',
      featureLabel: 'Exam Results',
      presenceTitle: clip(
        `Exam Results — ${subject} (${source}${shortDate ? ` ${shortDate}` : ''})`,
        120
      ),
      detailText: clip(
        [`Book: ${source}`, fullDate, countLabel].filter(Boolean).join(' · '),
        220
      ),
      sessionKey: `exam_results:${subject}:${source}:${year ?? ''}:${month ?? ''}`,
    };
  }

  if (input.currentTab === 'setup') {
    if (input.isTopicModalOpen) {
      return {
        featureId: 'setup',
        featureLabel: formatFeatureLabel('setup'),
        presenceTitle: 'Exam Portal — By Topics Picker',
        detailText: 'Choosing topics & item counts for a By Topics drill',
        sessionKey: 'setup',
      };
    }

    const setupDetail = input.examDetails
      ? `Selected: ${input.examDetails.source ?? 'Gillesania'} · ${input.examDetails.subject} ${input.examDetails.month} ${input.examDetails.year}`
      : undefined;

    return {
      featureId: 'setup',
      featureLabel: formatFeatureLabel('setup'),
      presenceTitle: 'Exam Simulator',
      detailText: setupDetail,
      sessionKey: 'setup',
    };
  }

  if (input.currentTab === 'progress') {
    return {
      featureId: 'progress',
      featureLabel: formatFeatureLabel('progress'),
      presenceTitle: 'Progress Checker',
      detailText: input.subFeatureDetail || 'Review Checklist Overview',
      sessionKey: 'progress',
    };
  }

  if (input.currentTab === 'live') {
    return {
      featureId: 'live',
      featureLabel: formatFeatureLabel('live'),
      presenceTitle: 'Multiplayer & Guild Arena',
      detailText: input.subFeatureDetail || 'Browsing live rooms',
      sessionKey: 'live',
    };
  }

  if (input.currentTab === 'flashcards') {
    return {
      featureId: 'flashcards',
      featureLabel: formatFeatureLabel('flashcards'),
      presenceTitle: 'Formula Cards & Quizzes',
      detailText: input.subFeatureDetail || 'Term Quiz & Formula Deck',
      sessionKey: 'flashcards',
    };
  }

  if (input.currentTab === 'scratchpad') {
    return {
      featureId: 'scratchpad',
      featureLabel: formatFeatureLabel('scratchpad'),
      presenceTitle: 'Scratchpad Hub',
      detailText: input.subFeatureDetail || 'Managing exam scratchpads',
      sessionKey: 'scratchpad',
    };
  }

  const label = formatFeatureLabel(input.currentTab);
  return {
    featureId: input.currentTab,
    featureLabel: label,
    presenceTitle: label,
    detailText: input.subFeatureDetail,
    sessionKey: input.currentTab,
  };
}

/**
 * Resolves the two-line display for the Admin Panel Roster (`CURRENT / LAST FEATURE`),
 * gracefully enriching both new presence documents (`currentFeatureDetail`) and legacy
 * documents that only stored `currentFeature: "Sitting: MSTC"` + `examDetails`.
 */
export function resolvePresenceFeatureDisplay(
  presence?: PresenceLikeForDisplay | null
): { title: string; detail?: string } {
  if (!presence) {
    return { title: 'Portal Dashboard' };
  }

  const rawTitle = (presence.currentFeature || '').trim();
  const normalizedTitle = rawTitle.startsWith('exam_') ? formatFeatureLabel(rawTitle) : rawTitle;
  const explicitDetail = (presence.currentFeatureDetail || '').trim();

  if (explicitDetail) {
    return {
      title: normalizedTitle || 'Portal Dashboard',
      detail: explicitDetail,
    };
  }

  const ex = presence.examDetails;
  if (ex) {
    if (ex.isTopicDrill) {
      const names =
        ex.topicNames && ex.topicNames.length > 0
          ? ex.topicNames
          : resolveTopicNames(ex.topicIds ?? []).names;
      const summary = summarizeTopics(names);
      return {
        title:
          normalizedTitle && normalizedTitle.startsWith('By Topics:')
            ? normalizedTitle
            : `By Topics: ${summary}`,
        detail: [
          'By Topics',
          names.length > 0 ? names.join(', ') : undefined,
          ex.questionCount ? `${ex.questionCount} items` : undefined,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }

    if (normalizedTitle.startsWith('Sitting:') || presence.currentTab === 'setup') {
      const shortMonth = ex.month ? SHORT_MONTH[ex.month] ?? ex.month.slice(0, 3) : '';
      const shortDate = [shortMonth, ex.year].filter(Boolean).join(' ');
      const fullDate = [ex.month, ex.year].filter(Boolean).join(' ');
      const bookPart = ex.source ? `Book: ${ex.source}` : undefined;
      return {
        title: ex.source
          ? `Sitting: ${ex.subject} — ${ex.source}${shortDate ? ` (${shortDate})` : ''}`
          : `${normalizedTitle || `Sitting: ${ex.subject}`}${shortDate ? ` (${shortDate})` : ''}`,
        detail: [bookPart, fullDate, ex.questionCount ? `${ex.questionCount} items` : undefined]
          .filter(Boolean)
          .join(' · ') || undefined,
      };
    }
  }

  if (
    normalizedTitle === 'Sitting: MSTC' ||
    normalizedTitle === 'Sitting: HPGE' ||
    normalizedTitle === 'Sitting: PSAD'
  ) {
    const area = normalizedTitle.slice('Sitting: '.length);
    return {
      title: normalizedTitle,
      detail:
        area === 'MSTC'
          ? 'MSTC board sitting or earlier By Topics session (recorded before book/year details)'
          : `${area} board sitting (recorded before book/year details)`,
    };
  }

  return {
    title: normalizedTitle || 'Portal Dashboard',
  };
}
