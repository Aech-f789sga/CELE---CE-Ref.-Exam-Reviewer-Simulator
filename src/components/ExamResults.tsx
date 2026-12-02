import React, { useState, useEffect, useMemo } from 'react';
import {
  Question,
  SubjectArea,
  ExamMonth,
  ReferenceSource,
  SUBJECT_CONFIGS,
} from '../types/exam';
import confetti from 'canvas-confetti';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Home,
  ArrowRight,
  BarChart3,
  Lightbulb,
  FileSpreadsheet,
  Filter,
  PenTool,
  Tablet,
  FileCode,
  Download,
  Layers,
  BookOpen,
  Lock,
} from 'lucide-react';
import { EngineeringFigure } from './EngineeringFigure';
import { MathView } from './MathView';
import { SolutionFigures } from './SolutionFigures';
import { Scratchpad } from './Scratchpad';
import { isKeyPending, isTopicDrill, summariseScore } from '../data/grading';
import { breakdownForQuestions } from '../data/analytics';
import { loadDifficulty, setItemDifficulty } from '../data/itemDifficulty';
import type { DifficultyMap, ItemDifficulty } from '../data/itemDifficulty';
import { DifficultyRating } from './DifficultyRating';
import { getExamStorageBase } from '../utils/storage';
import {
  exportScratchpadBundle,
  generateScratchpadSvg,
  downloadFile,
  idbLoadCanvas,
} from '../utils/scratchpadStorage';

interface ExamResultsProps {
  subject: SubjectArea;
  year: number;
  month: ExamMonth;
  /** Review reference the paper came from; namespaces the scratchpad. */
  source?: ReferenceSource;
  questions: Question[];
  userAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
  timeSpentSeconds: number;
  onRetakeSameArea: () => void;
  onTakeNextArea: (nextSubject: SubjectArea) => void;
  onViewPerformance: () => void;
  onExitHome: () => void;
  /** Whose item ratings to honour when diagnosing this paper. */
  ownerId?: string;
}

export const ExamResults: React.FC<ExamResultsProps> = ({
  subject,
  year,
  month,
  source = 'Gillesania',
  questions,
  userAnswers,
  timeSpentSeconds,
  onRetakeSameArea,
  onTakeNextArea,
  onViewPerformance,
  onExitHome,
  ownerId,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'incorrect' | 'correct' | 'pending'>('all');
  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});
  const [isScratchpadOpen, setIsScratchpadOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  /*
   * Ratings are held in state as well as in storage so the topic chips below
   * re-derive the moment one is set. Reading storage straight into the memo
   * would mean a rating changed nothing on screen until the screen was
   * remounted — the one piece of feedback that proves the control works.
   */
  const [ratings, setRatings] = useState<DifficultyMap>(() => loadDifficulty(ownerId));

  const rate = (itemId: string, next: ItemDifficulty | null) => {
    setRatings(setItemDifficulty(itemId, next, ownerId));
  };

  const scratchpadDocId = getExamStorageBase(subject, year, month, source);
  const scratchpadPrefix = `${scratchpadDocId}_`;

  /**
   * Booklet page span that the answer key and worked solutions were printed on.
   * Derived from the question bank so the copy is correct for every exam
   * instead of being hard-wired to the PSAD April 2024 booklet.
   */
  const solutionPageRange = (() => {
    const pages = questions
      .flatMap((q) => [q.solution?.pageNumber, q.solution?.pageNumberEnd])
      .filter((p): p is number => typeof p === 'number');
    if (!pages.length) return null;
    const min = Math.min(...pages);
    const max = Math.max(...pages);
    return min === max ? `${min}` : `${min}–${max}`;
  })();

  /**
   * True when this sitting came from a solved-problem book (Besavilla) rather
   * than a PRC compilation. There is no printed A–D key in that case — the
   * learner self-marks against the printed solution — so the section headings
   * must not claim an "official master key".
   */
  const isWorkedSet = questions.some((q) => q.workedSolution);
  const workedCount = questions.filter((q) => q.workedSolution).length;

  const handleExportCescratch = async () => {    const bundle = await exportScratchpadBundle(scratchpadDocId);
    if (!bundle) {
      alert('No scratchpad drawings recorded for this session yet.');
      return;
    }
    const jsonStr = JSON.stringify(bundle, null, 2);
    downloadFile(jsonStr, `${subject}_${month}_${year}_Exam_Scratchpad.cescratch`, 'application/json');
    setExportMenuOpen(false);
  };

  const handleExportSvg = async () => {
    const sheet1Data = (await idbLoadCanvas(`${scratchpadPrefix}ce_scratchpad_canvas_page_1`)) || undefined;
    const svgStr = generateScratchpadSvg(
      {
        id: scratchpadDocId,
        title: `${subject} ${month} ${year} Exam Rough Sheets`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        type: 'exam_session',
        paperTexture: 'blueprint',
        paperBgColor: '#06131c',
        dpi: 600,
        notesText: '',
        totalPages: 5,
      },
      1,
      sheet1Data
    );
    downloadFile(svgStr, `${subject}_${month}_${year}_Exam_RoughSheet_1.svg`, 'image/svg+xml');
    setExportMenuOpen(false);
  };

  const handleExportPng = async () => {
    const sheet1Data = await idbLoadCanvas(`${scratchpadPrefix}ce_scratchpad_canvas_page_1`);
    if (!sheet1Data) {
      alert('Sheet 1 has no drawing yet.');
      return;
    }
    const a = document.createElement('a');
    a.download = `${subject}_${month}_${year}_Exam_Sheet_1_600DPI.png`;
    a.href = sheet1Data;
    a.click();
    setExportMenuOpen(false);
  };

  const subjectConfig = SUBJECT_CONFIGS[subject];

  // Calculate score
  /*
   * Items with no encoded key are left out of the figures rather than counted
   * as misses. Their `correctAnswer` is a placeholder, so grading them would
   * report a confident 0% and a FAILED verdict for a paper nobody could have
   * passed. `percentage` is null when the whole paper is unkeyed — a Physics
   * drill, today — and null is rendered as "not scored yet", never
   * as 0%.
   */
  const summary = summariseScore(questions, userAnswers);
  const correctCount = summary.correct;
  const totalQuestions = summary.scorable;
  const scoreKnown = summary.percentage !== null;
  const ratingPercentage = summary.percentage ?? 0;
  const isSubjectPassed = scoreKnown && ratingPercentage >= 50.0; // PRC rule: ≥ 50% in each subject
  const prcContribution = Math.round(ratingPercentage * subjectConfig.weight * 100) / 100;
  /** Nothing on the paper can be graded — a Physics drill, today. */
  const allPending = !scoreKnown && summary.pending > 0;
  /**
   * A drill, not a sitting. `subject`/`year`/`month` still hold the last setup
   * selection, so the header would otherwise claim "MSTC · May 0 Examination" —
   * which is where the old behaviour came from: a drill filed as a board paper.
   */
  const topicDrill = isTopicDrill(questions);

  /*
   * The diagnosis, at the moment it is most useful — immediately after
   * submitting, while the paper is still fresh. Only topics with at least two
   * scorable items are listed: a single question is a coin flip, not a
   * weakness, and showing it would send the learner to the wrong chapter.
   */
  const topicRows = useMemo(() => {
    if (!scoreKnown) return [];
    /*
     * `ratings` is the live map, so rating an item in the review below moves the
     * chip immediately. A board paper's own contribution to the mastery panel is
     * recomputed from the same map, which means this strip and the panel can
     * never disagree about what a paper cost.
     */
    return breakdownForQuestions(questions, userAnswers, subject, ratings)
      .rows.filter((row) => row.scorable >= 2)
      .slice(0, 6);
  }, [questions, userAnswers, subject, scoreKnown, ratings]);

  /** How many items on *this* paper carry a rating, for the chip caption. */
  const ratedHere = useMemo(
    () => questions.filter((q) => ratings[q.id]).length,
    [questions, ratings]
  );

  // Trigger celebration confetti if passed
  useEffect(() => {
    if (scoreKnown && ratingPercentage >= 70.0) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  }, [ratingPercentage, scoreKnown]);

  const toggleExpand = (qId: string) => {
    setExpandedSolutions((prev) => ({
      ...prev,
      [qId]: !prev[qId],
    }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    questions.forEach((q) => {
      all[q.id] = true;
    });
    setExpandedSolutions(all);
  };

  const collapseAll = () => {
    setExpandedSolutions({});
  };

  // Determine next subject in standard PRC board sequence: MSTC -> HPGE -> PSAD
  const getNextSubject = (): SubjectArea => {
    if (subject === 'MSTC') return 'HPGE';
    if (subject === 'HPGE') return 'PSAD';
    return 'MSTC';
  };
  const nextSubject = getNextSubject();

  // Filtered questions for solutions list
  const filteredQuestions = questions.filter((q) => {
    // An unkeyed item is neither correct nor incorrect — there is no key to
    // compare against — so it is its own category rather than a "mistake".
    if (isKeyPending(q)) return filterType === 'all' || filterType === 'pending';
    if (filterType === 'pending') return false;
    const isCorrect = userAnswers[q.id] === q.correctAnswer;
    if (filterType === 'correct') return isCorrect;
    if (filterType === 'incorrect') return !isCorrect;
    return true;
  });

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-24">
      {/* Scorecard Hero */}
      <div
        data-themed-card="true"
        className={`rounded-3xl p-6 sm:p-8 border-2 shadow-2xl relative overflow-hidden bg-blueprint-grid bg-slate-900/95 ${
          !scoreKnown
            ? 'border-amber-500/40'
            : isSubjectPassed
              ? 'border-emerald-500/40'
              : 'border-rose-500/40'
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent ${
            !scoreKnown
              ? 'to-amber-500/10'
              : isSubjectPassed
                ? 'to-emerald-500/10'
                : 'to-rose-500/10'
          }`}
        />
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-semibold">
              {topicDrill ? (
                <>
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-slate-300">By topics · Practice drill</span>
                </>
              ) : (
                <>
                  <span className="font-tech-mono text-amber-400">{subject}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-300">{month} {year} Examination</span>
                </>
              )}
            </div>

            <h1 className="font-arnie text-3xl sm:text-4xl font-bold text-white tracking-wide">
              {topicDrill ? 'By-topics Drill' : subjectConfig.name}
            </h1>

            <p className="text-slate-300 text-sm max-w-xl">
              Completed in {formatTime(timeSpentSeconds)}.{' '}
              {summary.pending > 0 ? (
                <>
                  <strong className="text-amber-400">
                    {summary.pending} of {questions.length} items
                  </strong>{' '}
                  come from a booklet whose answer key has not been encoded yet, so they are not
                  scored and no key is shown. Your answers are kept with this report. Scores for
                  these items will be announced once their answer key is encoded on the site.
                </>
              ) : topicDrill ? (
                <>
                  Scored against the printed key for these items. A drill is{' '}
                  <strong className="text-amber-400">practice</strong>, so this sitting is not
                  recorded and does not count towards your GWA or the leaderboards.
                </>
              ) : questions.some((q) => q.workedSolution) ? (
                <>
                  Every worked item below is scored from your own self-mark against the
                  booklet&apos;s <strong className="text-amber-400">printed solution</strong>
                  {solutionPageRange && <> (booklet pp. {solutionPageRange})</>}.
                </>
              ) : (
                <>
                  Review your answers against the official{' '}
                  <strong className="text-amber-400">Answer Key</strong>
                  {solutionPageRange && <> (booklet p. {solutionPageRange})</>} and the{' '}
                  <strong className="text-amber-400">scanned Worked Solutions</strong> below.
                </>
              )}
            </p>

            {/* PRC Subject Status Tag */}
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-2">
              {!scoreKnown ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold font-tech-mono">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>SCORE PENDING — ANSWER KEY NOT YET ENCODED</span>
                </span>
              ) : topicDrill ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-slate-800 text-slate-200 border border-slate-600 text-xs font-bold font-tech-mono">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>DRILL SCORE — PRACTICE ONLY</span>
                </span>
              ) : isSubjectPassed ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold font-tech-mono">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>PRC AREA CRITERION SATISFIED (≥ 50.00%)</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold font-tech-mono">
                  <XCircle className="w-4 h-4 text-rose-400" />
                  <span>BELOW 50.00% MINIMUM THRESHOLD (FAILED)</span>
                </span>
              )}

              {topicDrill ? (
                <span className="px-3 py-1 rounded-xl bg-slate-800 text-slate-400 text-xs font-tech-mono border border-slate-700">
                  Not counted towards your GWA or the leaderboards
                </span>
              ) : scoreKnown ? (
                <span className="px-3 py-1 rounded-xl bg-slate-800 text-slate-300 text-xs font-tech-mono border border-slate-700">
                  PRC Weight: {subjectConfig.weightPercent}% (Contributes: {prcContribution.toFixed(2)}%)
                </span>
              ) : (
                <span className="px-3 py-1 rounded-xl bg-slate-800 text-slate-400 text-xs font-tech-mono border border-slate-700">
                  Not counted towards your GWA or the leaderboards
                </span>
              )}
            </div>
          </div>

          {/* Rating Badge */}
          <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-xl shrink-0 min-w-[200px]">
            <span className="text-[11px] text-slate-400 uppercase tracking-widest font-semibold font-tech-mono">
              {scoreKnown ? 'AREA RATING' : 'SCORE'}
            </span>
            <div className="font-arnie text-5xl font-bold tracking-tight text-white my-1">
              <span
                className={
                  !scoreKnown
                    ? 'text-amber-400'
                    : isSubjectPassed
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                }
              >
                {scoreKnown ? `${ratingPercentage.toFixed(1)}%` : '—'}
              </span>
            </div>
            <span className="text-xs text-slate-400 font-tech-mono text-center">
              {scoreKnown
                ? `${correctCount} / ${totalQuestions} Correct`
                : `${summary.pending} item${summary.pending === 1 ? '' : 's'} awaiting key`}
            </span>
          </div>
        </div>

        {/* By-topic diagnosis */}
        {topicRows.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-semibold text-slate-200">Where this paper was lost</span>
              <span className="text-[10px] text-slate-500">
                {ratedHere > 0
                  ? `weakest first · ${ratedHere} item${ratedHere === 1 ? '' : 's'} rated`
                  : 'weakest first · rate items below to weight these'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {topicRows.map((row) => {
                /*
                 * The chips are ordered by weighted accuracy, so they must also
                 * *read* weighted accuracy — otherwise a 55% chip can sit below
                 * a 40% one and look like a sorting bug. The unweighted figure
                 * moves into the tooltip, where it explains the difference
                 * without competing with the headline.
                 */
                const pct = row.weightedAccuracy;
                const tone =
                  pct < 50
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    : pct < 70
                      ? 'bg-orange-500/15 text-orange-300 border-orange-500/40'
                      : pct < 85
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
                return (
                  <span
                    key={row.topicId}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] ${tone}`}
                    title={`${row.correct} of ${row.scorable} correct${row.blank > 0 ? `, ${row.blank} left blank` : ''}${
                      row.rated > 0 ? ` · weighted ${row.weightedAccuracy}%, unweighted ${row.accuracy}%` : ''
                    }`}
                  >
                    <span className="truncate max-w-[190px]">{row.label}</span>
                    <span className="font-bold tabular-nums">{pct}%</span>
                    <span className="opacity-60 tabular-nums">{row.scorable}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons Toolbar */}
        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-wrap items-center justify-center sm:justify-start gap-3">
          {/*
            Both of these start a *board paper* — `onRetakeSameArea` re-runs the
            setup selection, and the next area is a subject. On a drill report
            they would silently launch the wrong thing, filed under whatever
            paper was last selected, so they are left out here.
          */}
          {!topicDrill && (
            <>
              <button
                type="button"
                onClick={onRetakeSameArea}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold font-arnie tracking-wide transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-amber-400" />
                <span>Retake {subject}</span>
              </button>

              <button
                type="button"
                onClick={() => onTakeNextArea(nextSubject)}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold font-arnie tracking-wide transition-colors shadow-md cursor-pointer"
              >
                <span>Take Next Area ({nextSubject})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onViewPerformance}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold font-arnie tracking-wide transition-colors cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            <span>View Paired Cycles &amp; GWA Rating</span>
          </button>

          <button
            type="button"
            onClick={onExitHome}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800/80 text-slate-400 hover:text-white text-xs font-medium transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Portal Home</span>
          </button>
        </div>
      </div>

      {/* EXAM SCRATCHPAD & ROUGH CALCULATIONS RECORD */}
      <div data-themed-card="true" className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-cyan-500/10" />
        <div className="relative z-10 flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30 shrink-0">
            <PenTool className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2">
              <h3 className="font-arnie text-sm sm:text-base font-bold text-white tracking-wide">
                Exam Scratchpad &amp; Rough Calculations
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                5 Sheets Saved
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-xl">
              All rough calculations, drawings, and notes created during this exam session were saved with your submission.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsScratchpadOpen(true)}
            className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-all shadow-md shadow-cyan-500/20 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Open &amp; Review Scratchpad</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
              title="Download Scratchpad files for tablets or other apps"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Download Files</span>
              <span className="text-[8px]">▼</span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 p-2 rounded-xl bg-slate-950 border border-slate-700 shadow-2xl z-40 text-xs space-y-1 animate-in fade-in zoom-in-95 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={handleExportCescratch}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center space-x-2 cursor-pointer transition-colors"
                >
                  <Tablet className="w-3.5 h-3.5 text-cyan-400" />
                  <div>
                    <div className="font-semibold text-[11px]">.cescratch (Universal)</div>
                    <div className="text-[9px] text-slate-500">Editable bundle for tablets/apps</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportSvg}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center space-x-2 cursor-pointer transition-colors"
                >
                  <FileCode className="w-3.5 h-3.5 text-amber-400" />
                  <div>
                    <div className="font-semibold text-[11px]">.svg (Vector / Tablets)</div>
                    <div className="text-[9px] text-slate-500">GoodNotes, Notability, Procreate</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleExportPng}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center space-x-2 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <div>
                    <div className="font-semibold text-[11px]">.png (600+ DPI Archival)</div>
                    <div className="text-[9px] text-slate-500">Full ultra-HD raster print</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: PAGE 11 OFFICIAL ANSWER KEYS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-arnie text-lg font-bold text-white tracking-wide">
                {allPending ? (
                  'Answer Key Not Yet Encoded'
                ) : topicDrill ? (
                  isWorkedSet ? 'Worked Solutions' : 'Answer Key & Your Responses'
                ) : (
                  <>
                    {solutionPageRange
                      ? `Booklet ${solutionPageRange.includes('–') ? 'pp.' : 'p.'} ${solutionPageRange}: `
                      : 'Page 11: '}
                    {isWorkedSet ? 'Worked Solutions' : 'Official Answer Keys'}
                  </>
                )}
              </h2>
              <p className="text-[11px] text-slate-400">
                {allPending ? (
                  <>
                    Your responses are recorded. The answer key has not been published yet, so
                    nothing here is marked right or wrong and no score is reported.
                  </>
                ) : isWorkedSet ? (
                  `Printed solutions from the review book, scored against your self-marks${
                    workedCount < questions.length
                      ? ` (${workedCount} worked, ${questions.length - workedCount} keyed)`
                      : ''
                  }`
                ) : topicDrill ? (
                  'Printed key for these items, with your response beside each one'
                ) : (
                  'Official PRC Examination Master Key & Candidate Response Comparison'
                )}
              </p>
            </div>
          </div>
          <span className="text-xs text-amber-400 font-tech-mono font-bold bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30">
            {scoreKnown
              ? `${correctCount} Correct • ${totalQuestions - correctCount} Incorrect`
              : `${summary.pending} awaiting key`}
          </span>
        </div>

        {/* Answer key grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-10 gap-2">
          {questions.map((q) => {
            const userAns = userAnswers[q.id];
            const pending = isKeyPending(q);
            const isCorrect = !pending && userAns === q.correctAnswer;
            return (
              <div
                key={q.id}
                className={`p-2.5 rounded-xl border text-center transition-all ${
                  pending
                    ? 'bg-amber-500/5 border-amber-500/25 text-amber-300/90'
                    : isCorrect
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                <div className="text-[10px] text-slate-400 font-tech-mono mb-1">
                  Q{q.number}
                </div>
                <div className="font-tech-mono font-bold text-sm">
                  {pending ? (
                    <span className="text-[10px] text-amber-300/90">KEY PENDING</span>
                  ) : q.workedSolution ? (
                    <span className="text-[11px] text-slate-300">WORKED</span>
                  ) : (
                    <>
                      KEY: <span className="text-white">{q.correctAnswer}</span>
                    </>
                  )}
                </div>
                <div className="text-[10px] mt-1 font-tech-mono">
                  You: {userAns ? (
                    <strong
                      className={
                        pending ? 'text-slate-200' : isCorrect ? 'text-emerald-400' : 'text-rose-400'
                      }
                    >
                      {q.workedSolution ? (isCorrect ? 'SOLVED' : 'MISSED') : userAns}
                    </strong>
                  ) : (
                    <span className="text-slate-500 italic">None</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: PAGES 11-33 STEP-BY-STEP ENGINEERING SOLUTIONS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-arnie text-lg font-bold text-white tracking-wide">
                {solutionPageRange ? `Booklet pp. ${solutionPageRange}: ` : 'Pages 11–33: '}Detailed Worked Solutions
              </h2>
              <p className="text-[11px] text-slate-400">
                Complete engineering computations, derivations, and formulas
              </p>
            </div>
          </div>

          {/* Filter & Expand Controls */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center bg-slate-950 rounded-xl p-1 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'all'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterType('incorrect')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'incorrect'
                    ? 'bg-rose-500 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Mistakes ({totalQuestions - correctCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterType('correct')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'correct'
                    ? 'bg-emerald-500 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Correct ({correctCount})
              </button>
              {summary.pending > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterType('pending')}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                    filterType === 'pending'
                      ? 'bg-amber-500/80 text-slate-950 font-bold'
                      : 'text-amber-300/80 hover:text-amber-200'
                  }`}
                >
                  Awaiting key ({summary.pending})
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-[11px] text-slate-300"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-[11px] text-slate-300"
            >
              Collapse
            </button>
          </div>
        </div>

        {/* List of Questions with Solutions */}
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const userAns = userAnswers[q.id];
            const pending = isKeyPending(q);
            const isCorrect = !pending && userAns === q.correctAnswer;
            const isExpanded = expandedSolutions[q.id] ?? true; // default expanded

            return (
              <div
                key={q.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  pending
                    ? 'bg-slate-950/70 border-amber-900/40'
                    : isCorrect
                      ? 'bg-slate-950/70 border-slate-800'
                      : 'bg-rose-950/10 border-rose-900/40'
                }`}
              >
                {/* Header row */}
                <div
                  onClick={() => toggleExpand(q.id)}
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-tech-mono font-bold text-xs shrink-0 ${
                      isCorrect
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}>
                      #{q.number}
                    </span>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                          {q.category}
                        </span>
                        <span className="text-[10px] text-slate-500 font-tech-mono">
                          {q.solution.pageNumber ? `Page ${q.solution.pageNumber}` : 'Written'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 line-clamp-1 mt-0.5">
                        <MathView text={q.text} />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 shrink-0">
                    <div className="text-right text-xs font-tech-mono">
                      {pending ? (
                        <>
                          <span className="text-slate-400 text-[10px] block">ANSWER</span>
                          <strong className="text-amber-300">pending</strong>
                          {userAns && (
                            <span className="text-slate-300 ml-1.5">(You: {userAns})</span>
                          )}
                        </>
                      ) : q.workedSolution ? (
                        <>
                          <span className="text-slate-400 text-[10px] block">SELF-MARK</span>
                          <strong className={isCorrect ? 'text-emerald-400' : 'text-rose-400'}>
                            {userAns ? (isCorrect ? 'SOLVED' : 'MISSED') : '—'}
                          </strong>
                        </>
                      ) : (
                        <>
                          <span className="text-slate-400 text-[10px] block">ANSWER</span>
                          <strong className="text-emerald-400">({q.correctAnswer})</strong>
                          {userAns && userAns !== q.correctAnswer && (
                            <span className="text-rose-400 ml-1.5">(You: {userAns})</span>
                          )}
                        </>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 px-2 py-1 bg-slate-900 rounded border border-slate-800">
                      {isExpanded ? 'Hide' : 'Show'}
                    </span>
                  </div>
                </div>

                {/* Expanded Solution Body */}
                {isExpanded && (
                  <div className="p-5 border-t border-slate-800 bg-slate-950/90 space-y-4">
                    {/* Full Question Text */}
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="font-arnie text-sm text-slate-200 leading-relaxed">
                        <MathView text={q.text} />
                      </div>
                      {q.figureSvg && (
                        <EngineeringFigure
                          figureSvg={q.figureSvg}
                          figureCaption={q.figureCaption}
                        />
                      )}
                    </div>

                    {/* Choices recap (multiple-choice items only) */}
                    {q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt) => (
                          <div
                            key={opt.label}
                            className={`p-2 rounded-lg border font-tech-mono flex items-center space-x-2 ${
                              pending
                                ? userAns === opt.label
                                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-100 font-bold'
                                  : 'bg-slate-900/60 border-slate-800 text-slate-400'
                                : opt.label === q.correctAnswer
                                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-bold'
                                  : userAns === opt.label
                                    ? 'bg-rose-500/15 border-rose-500 text-rose-300'
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
                            }`}
                          >
                            <span className="font-bold">({opt.label})</span>
                            <span>
                              <MathView text={opt.text} />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Solution Steps & Derivation */}
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center space-x-2 text-amber-400 font-semibold text-xs">
                        <Lightbulb className="w-4 h-4" />
                        <span className="font-arnie text-sm">
                          {q.solution.images?.length
                            ? `Worked Solution • ${q.solution.pageNumberEnd && q.solution.pageNumberEnd !== q.solution.pageNumber ? `Booklet pp. ${q.solution.pageNumber}–${q.solution.pageNumberEnd}` : `Booklet p. ${q.solution.pageNumber ?? '—'}`}`
                            : 'Step-by-Step Solution Breakdown'}
                        </span>
                      </div>

                      {q.solution.images?.length ? (
                        <SolutionFigures
                          images={q.solution.images}
                          alt={`${q.category} solution`}
                          collapsible
                        />
                      ) : (
                        <>
                          <div className="text-xs text-slate-300 leading-relaxed italic bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                            <MathView text={q.solution.summary} />
                          </div>

                          {q.solution.formulas && (
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-amber-300 space-y-1.5">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">
                            Governing Civil Engineering Formulas (LaTeX):
                          </span>
                          {q.solution.formulas.map((f, i) => (
                            <div key={i} className="pl-2 border-l-2 border-amber-500 py-0.5">
                              <MathView formula block={false} text={f} className="text-amber-200" />
                            </div>
                          ))}
                        </div>
                      )}

                          <div className="space-y-2 pt-1 text-xs text-slate-200">
                            {q.solution.steps.map((st, i) => (
                              <div key={i} className="p-2.5 rounded-lg bg-slate-900/40 border border-slate-800/60 leading-relaxed font-sans">
                                <MathView text={st} />
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      {q.solution.note && (
                        <div className="text-[11px] leading-relaxed text-amber-300/90 border-l-2 border-amber-500/50 pl-2.5">
                          <MathView text={q.solution.note} />
                        </div>
                      )}

                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs font-tech-mono">
                        <span className="text-slate-300">Final Answer:</span>
                        <strong className="text-emerald-300 text-sm">
                          <MathView text={q.solution.finalAnswer} />
                        </strong>
                      </div>

                      {/*
                        Rate it here, not during the sitting. The solution is
                        only now on screen, so this is the first moment the
                        learner can honestly say whether the item was easy or
                        hard — and it is the only moment for a board paper, which
                        never passes through the drill header where the control
                        lives.

                        Key-pending items are excluded: there is no answer to
                        judge against, and a rating there would weight a topic
                        on an item that cannot even be scored.
                      */}
                      {!pending && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-slate-400">
                            How hard was this one?{' '}
                            <span className="text-slate-500">
                              {topicDrill
                                ? 'It weights this topic and steers the next drill draw.'
                                : 'It weights this topic in your analytics.'}
                            </span>
                          </span>
                          <DifficultyRating
                            variant="panel"
                            label=""
                            value={ratings[q.id]}
                            onRate={(next) => rate(q.id, ratings[q.id] === next ? null : next)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Exam Scratchpad Modal */}
      {isScratchpadOpen && (
        <Scratchpad
          isOpen={isScratchpadOpen}
          onClose={() => setIsScratchpadOpen(false)}
          isDocked={false}
          storageKeyPrefix={scratchpadPrefix}
          title={`${topicDrill ? 'By-topics drill' : `${subject} ${month} ${year}`} Exam Rough Sheets (${
            scoreKnown ? `${ratingPercentage}%` : 'score pending'
          })`}
          documentId={scratchpadDocId}
        />
      )}
    </div>
  );
};
