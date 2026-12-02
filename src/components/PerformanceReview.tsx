import React, { useEffect, useState } from 'react';
import {
  ExamAttempt,
  PairedCycle,
  SubjectArea,
  SUBJECT_CONFIGS,
} from '../types/exam';
import { computePairedCycles, clearAllAttempts, seedSampleAttempts, removeSampleAttempts } from '../utils/storage';
import { isSampleAttempt, SAMPLE_ATTEMPT_COUNT } from '../data/sampleAttempts';
import { getDrillResults } from '../data/drillResults';
import type { DrillResult } from '../data/drillResults';
import { loadDifficulty } from '../data/itemDifficulty';
import type { DifficultyMap } from '../data/itemDifficulty';
import { AnalyticsSection } from './analytics/AnalyticsSection';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Clock,
  Calendar,
  Layers,
  Sparkles,
  BookOpen,
  PlusCircle,
  Trash2,
  Calculator,
  ChevronRight,
  PenTool,
  Heart,
  Lock,
} from 'lucide-react';

interface PerformanceReviewProps {
  attempts: ExamAttempt[];
  onAttemptsChange: (updated: ExamAttempt[]) => void;
  onTakeExamArea: (subject: SubjectArea) => void;
  onOpenScratchpad?: (padId?: string) => void;
  onOpenDonation?: () => void;
  /**
   * Only the administrator may wipe attempt history. Examinees keep their own
   * record so a bad cycle stays visible to them; the reset is a support action,
   * not a self-service one.
   */
  isAdmin?: boolean;
  /**
   * Whose item ratings to read. Omitted means the shared bucket, which is what
   * an anonymous session writes to — so the panel always reads the same key the
   * drill control wrote.
   */
  ownerId?: string;
}

export const PerformanceReview: React.FC<PerformanceReviewProps> = ({
  attempts,
  onAttemptsChange,
  onTakeExamArea,
  onOpenScratchpad,
  onOpenDonation,
  isAdmin = false,
  ownerId,
}) => {
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [drills, setDrills] = useState<DrillResult[]>(() => getDrillResults());
  const [difficulty, setDifficulty] = useState<DifficultyMap>(() => loadDifficulty(ownerId));
  const cycles = computePairedCycles(attempts);

  /*
   * Drills are written from the exam submit handler, which lives in App, so the
   * ledger changes without this component re-rendering. Listening for the
   * custom event (and `storage`, for a second tab) keeps the mastery panel in
   * step without lifting drill state into App for a panel only this screen uses.
   *
   * The difficulty map is read here rather than passed down from App because it
   * is written by the drill control, which lives in the exam engine: the two
   * components never share a render pass, so the only common ground is storage.
   * `focus` covers the case of rating an item, switching tabs and coming back.
   */
  useEffect(() => {
    const sync = () => {
      setDrills(getDrillResults());
      setDifficulty(loadDifficulty(ownerId));
    };
    window.addEventListener('ce_board_drills_updated', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('ce_board_drills_updated', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, [ownerId]);

  // Subject statistics
  const getSubjectMetrics = (subject: SubjectArea) => {
    const list = attempts.filter((a) => a.subject === subject);
    if (list.length === 0) return null;
    const scores = list.map((a) => a.ratingPercentage);
    const best = Math.max(...scores);
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
    const passedCount = list.filter((a) => a.passedArea).length;
    return {
      totalAttempts: list.length,
      bestRating: best,
      averageRating: avg,
      passingRate: Math.round((passedCount / list.length) * 100),
    };
  };

  const mstcMetrics = getSubjectMetrics('MSTC');
  const hpgeMetrics = getSubjectMetrics('HPGE');
  const psadMetrics = getSubjectMetrics('PSAD');

  const handleClear = () => {
    if (!isAdmin) return;
    clearAllAttempts();
    onAttemptsChange([]);
    setShowClearConfirm(false);
  };

  const handleSeed = () => {
    const seeded = seedSampleAttempts();
    onAttemptsChange(seeded);
  };

  /**
   * Undo for the demo. Deliberately not admin-gated: whoever can press "load
   * demonstration data" has to be able to take it back off, and the filter only
   * ever matches records the seeder wrote.
   */
  const handleRemoveSample = () => {
    const kept = removeSampleAttempts();
    onAttemptsChange(kept);
  };

  const sampleCount = attempts.filter(isSampleAttempt).length;

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div data-tour="performance-content" className="max-w-6xl mx-auto space-y-8 pb-24">
      {/* Header Banner */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden bg-blueprint-grid">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5" />
              <span>Official PRC Licensure Rating System</span>
            </div>
            <h1 className="font-arnie text-3xl sm:text-4xl font-bold text-white tracking-wide">
              Performance Review &amp; Paired Cycles
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onOpenDonation) onOpenDonation();
                else window.dispatchEvent(new CustomEvent('open-admin-donation'));
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300 text-xs font-bold transition-all hover:scale-[1.02] cursor-pointer shadow-sm"
              title="Admin Donation & Platform Support (GCash / InstaPay)"
            >
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-500/30" />
              <span>Admin Donation</span>
            </button>

            {attempts.length === 0 && (
              <button
                type="button"
                onClick={handleSeed}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-arnie font-bold text-xs tracking-wider transition-colors shadow-lg cursor-pointer"
                title={`Loads ${SAMPLE_ATTEMPT_COUNT} demonstration sittings so you can see what the analytics look like`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Load Demonstration Attempt Data</span>
              </button>
            )}

            {sampleCount > 0 && (
              <button
                type="button"
                onClick={handleRemoveSample}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-rose-500/15 border border-amber-500/40 hover:border-rose-500/40 text-amber-300 hover:text-rose-300 text-xs font-bold transition-colors cursor-pointer"
                title="Deletes the demonstration sittings only — your own attempts are left untouched"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove sample data ({sampleCount})</span>
              </button>
            )}

            {/*
             * The loader lives in the empty state, which leaves a learner with
             * two real sittings and a mostly blank panel with no way to see what
             * it fills into. This is the same action, kept quiet so it does not
             * compete with their actual history.
             */}
            {attempts.length > 0 && sampleCount === 0 && (
              <button
                type="button"
                onClick={handleSeed}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 text-xs transition-colors cursor-pointer"
                title={`Adds ${SAMPLE_ATTEMPT_COUNT} demonstration sittings to this page — removable in one click, and they stand down the first time you sit a paper`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Preview sample data</span>
              </button>
            )}

            {attempts.length > 0 &&
              (isAdmin ? (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-800 hover:bg-rose-500/10 hover:border-rose-500/30 text-slate-400 hover:text-rose-400 text-xs transition-colors cursor-pointer"
                  title="Administrator only: delete all logged attempts"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset History</span>
                </button>
              ) : (
                <span
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-800/60 text-slate-500 text-xs cursor-not-allowed select-none"
                  title="Attempt history can only be reset by the administrator. Contact admin via the support button if you need a reset."
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Reset History (admin only)</span>
                </span>
              ))}
          </div>
        </div>
      </div>

      {/*
       * The banner sits above the analytics, not inside it, because the numbers
       * underneath are indistinguishable from a real record once they render —
       * a learner must not read a demonstration 65.7% as their own result. The
       * remove control is repeated here rather than only in the header so it is
       * next to the thing it explains.
       */}
      {sampleCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <p className="text-[11px] leading-relaxed text-amber-100/90">
              <strong className="font-bold text-amber-300">
                {sampleCount} demonstration sitting{sampleCount === 1 ? '' : 's'}
              </strong>{' '}
              are mixed into this page so you can see what the analytics look like once you have
              history. They are generated against real board papers, not your own results — remove
              them at any time and everything else on this page stays exactly as it was. They also
              stand down by themselves the first time you sit a paper here, so a demonstration never
              ends up averaged into your record.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRemoveSample}
            className="shrink-0 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-950/40 hover:bg-rose-500/20 border border-amber-500/40 hover:border-rose-500/50 text-amber-200 hover:text-rose-200 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove sample data</span>
          </button>
        </div>
      )}

      {/* SECTION 0: ANALYTICS — what the scores mean, before the ledger of them */}
      <AnalyticsSection attempts={attempts} drills={drills} difficulty={difficulty} />

      {/* SECTION 1: PAIRED EXAM CYCLES (PRC 35% MSTC + 30% HPGE + 35% PSAD) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold text-sm">
              ★
            </span>
            <h2 className="font-arnie text-xl font-bold text-white tracking-wide">
              Paired Board Exam Cycles (Order of Attempts)
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-tech-mono">
            {cycles.length} Cycle{cycles.length !== 1 ? 's' : ''} Tracked
          </span>
        </div>

        {cycles.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
            <p className="text-slate-400 text-sm">
              No examination attempts recorded yet. Take an exam in MSTC, HPGE, or PSAD to begin tracking paired cycles.
            </p>
            <div className="flex justify-center space-x-3">
              <button
                type="button"
                onClick={() => onTakeExamArea('MSTC')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs font-arnie tracking-wide cursor-pointer"
              >
                Take MSTC Exam
              </button>
              <button
                type="button"
                onClick={handleSeed}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Load Sample Data Demo
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {cycles.map((cycle) => {
              const mstc = cycle.mstcAttempt;
              const hpge = cycle.hpgeAttempt;
              const psad = cycle.psadAttempt;

              const mstcScore = mstc?.ratingPercentage ?? null;
              const hpgeScore = hpge?.ratingPercentage ?? null;
              const psadScore = psad?.ratingPercentage ?? null;

              const mstcContrib = mstcScore !== null ? Math.round(mstcScore * 0.35 * 100) / 100 : null;
              const hpgeContrib = hpgeScore !== null ? Math.round(hpgeScore * 0.30 * 100) / 100 : null;
              const psadContrib = psadScore !== null ? Math.round(psadScore * 0.35 * 100) / 100 : null;

              return (
                <div
                  key={cycle.cycleNumber}
                  data-themed-card="true"
                  className={`rounded-2xl border-2 p-6 shadow-xl transition-all relative overflow-hidden bg-slate-900/90 ${
                    cycle.isComplete
                      ? cycle.isPassed
                        ? 'border-emerald-500/50'
                        : 'border-rose-500/50'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  {cycle.isComplete && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent ${
                        cycle.isPassed ? 'to-emerald-500/10' : 'to-rose-500/10'
                      }`}
                    />
                  )}
                  <div className="relative z-10">
                  {/* Cycle Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-3">
                    <div className="flex items-center space-x-3">
                      <span className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-arnie text-xl font-bold">
                        #{cycle.cycleNumber}
                      </span>
                      <div>
                        <h3 className="font-arnie text-lg font-bold text-white tracking-wide">
                          Board Exam Simulation Cycle #{cycle.cycleNumber}
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Paired Attempt #{cycle.cycleNumber} across MSTC, HPGE, and PSAD
                        </p>
                      </div>
                    </div>

                    {/* Overall Status Badge */}
                    <div>
                      {cycle.isComplete ? (
                        cycle.isPassed ? (
                          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs font-tech-mono shadow-md">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>PASSED</span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-xs font-tech-mono shadow-md">
                            <XCircle className="w-4 h-4 text-rose-400" />
                            <span>FAILED (PRC CRITERION NOT MET)</span>
                          </div>
                        )
                      ) : (
                        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold text-xs font-tech-mono">
                          <AlertTriangle className="w-4 h-4" />
                          <span>INCOMPLETE ({[mstc, hpge, psad].filter(Boolean).length}/3 AREAS TAKEN)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3 Area Breakdown Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
                    {/* MSTC Item */}
                    <div className={`p-4 rounded-xl border ${
                      mstc
                        ? mstcScore! >= 50
                          ? 'border-amber-500/40 bg-amber-500/5'
                          : 'border-rose-500/40 bg-rose-500/5'
                        : 'border-slate-800 bg-slate-950/40 border-dashed'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-400 font-tech-mono">
                          MSTC (35%)
                        </span>
                        {mstc ? (
                          <span className="text-[10px] text-slate-400 font-tech-mono">
                            {mstc.month} {mstc.year}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">Not taken yet</span>
                        )}
                      </div>

                      {mstc ? (
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-arnie font-bold text-white">
                              {mstcScore?.toFixed(1)}%
                            </span>
                            <span className="text-xs font-tech-mono text-amber-300">
                              +{mstcContrib?.toFixed(2)}% GWA
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                            <span>Score: {mstc.score}/{mstc.totalQuestions}</span>
                            <span className={mstcScore! >= 50 ? 'text-emerald-400' : 'text-rose-400 font-bold'}>
                              {mstcScore! >= 50 ? '≥ 50% Met' : '< 50% Failed!'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => onTakeExamArea('MSTC')}
                            className="w-full py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold font-arnie tracking-wide border border-amber-500/30 cursor-pointer"
                          >
                            + Take MSTC Now
                          </button>
                        </div>
                      )}
                    </div>

                    {/* HPGE Item */}
                    <div className={`p-4 rounded-xl border ${
                      hpge
                        ? hpgeScore! >= 50
                          ? 'border-cyan-500/40 bg-cyan-500/5'
                          : 'border-rose-500/40 bg-rose-500/5'
                        : 'border-slate-800 bg-slate-950/40 border-dashed'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-cyan-400 font-tech-mono">
                          HPGE (30%)
                        </span>
                        {hpge ? (
                          <span className="text-[10px] text-slate-400 font-tech-mono">
                            {hpge.month} {hpge.year}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">Not taken yet</span>
                        )}
                      </div>

                      {hpge ? (
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-arnie font-bold text-white">
                              {hpgeScore?.toFixed(1)}%
                            </span>
                            <span className="text-xs font-tech-mono text-cyan-300">
                              +{hpgeContrib?.toFixed(2)}% GWA
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                            <span>Score: {hpge.score}/{hpge.totalQuestions}</span>
                            <span className={hpgeScore! >= 50 ? 'text-emerald-400' : 'text-rose-400 font-bold'}>
                              {hpgeScore! >= 50 ? '≥ 50% Met' : '< 50% Failed!'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => onTakeExamArea('HPGE')}
                            className="w-full py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold font-arnie tracking-wide border border-cyan-500/30 cursor-pointer"
                          >
                            + Take HPGE Now
                          </button>
                        </div>
                      )}
                    </div>

                    {/* PSAD Item */}
                    <div className={`p-4 rounded-xl border ${
                      psad
                        ? psadScore! >= 50
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-rose-500/40 bg-rose-500/5'
                        : 'border-slate-800 bg-slate-950/40 border-dashed'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-emerald-400 font-tech-mono">
                          PSAD (35%)
                        </span>
                        {psad ? (
                          <span className="text-[10px] text-slate-400 font-tech-mono">
                            {psad.month} {psad.year}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic">Not taken yet</span>
                        )}
                      </div>

                      {psad ? (
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-arnie font-bold text-white">
                              {psadScore?.toFixed(1)}%
                            </span>
                            <span className="text-xs font-tech-mono text-emerald-300">
                              +{psadContrib?.toFixed(2)}% GWA
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                            <span>Score: {psad.score}/{psad.totalQuestions}</span>
                            <span className={psadScore! >= 50 ? 'text-emerald-400' : 'text-rose-400 font-bold'}>
                              {psadScore! >= 50 ? '≥ 50% Met' : '< 50% Failed!'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => onTakeExamArea('PSAD')}
                            className="w-full py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold font-arnie tracking-wide border border-emerald-500/30 cursor-pointer"
                          >
                            + Take PSAD Now
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Calculation Breakdown & Rule Evaluation */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2 text-xs font-tech-mono text-slate-300">
                        <Calculator className="w-3.5 h-3.5 text-amber-400" />
                        <span>GWA Calculation Formula:</span>
                        <span className="text-amber-400 font-bold">
                          ({mstcScore ?? 0}% × 0.35) + ({hpgeScore ?? 0}% × 0.30) + ({psadScore ?? 0}% × 0.35)
                        </span>
                      </div>
                      {cycle.failureReason && (
                        <p className="text-xs text-rose-400 font-medium">
                          • {cycle.failureReason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center space-x-4 shrink-0 font-tech-mono">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block uppercase">
                          {cycle.isComplete ? 'TOTAL COMPOSITE GWA' : 'PROJECTED GWA'}
                        </span>
                        <span className={`text-2xl font-bold font-arnie ${
                          cycle.compositeRating !== null && cycle.compositeRating >= 70.0
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}>
                          {cycle.compositeRating !== null ? `${cycle.compositeRating.toFixed(2)}%` : '—'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 border-l border-slate-800 pl-3">
                        <div>Target: ≥ 70.00%</div>
                        <div>Min Area: ≥ 50.00%</div>
                      </div>
                    </div>
                  </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: SUBJECT MASTERY CARDS */}
      <div className="space-y-4 pt-4">
        <h2 className="font-arnie text-xl font-bold text-white tracking-wide">
          Area Mastery Overview
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* MSTC Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-arnie font-bold text-amber-400 text-lg">MSTC (35%)</span>
              <span className="text-xs font-tech-mono text-slate-400">
                {mstcMetrics?.totalAttempts ?? 0} Attempts
              </span>
            </div>
            {mstcMetrics ? (
              <div className="space-y-2 pt-1 font-tech-mono text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Best Rating:</span>
                  <strong className="text-emerald-400">{mstcMetrics.bestRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Average Rating:</span>
                  <strong className="text-amber-400">{mstcMetrics.averageRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Passing (≥50%):</span>
                  <strong className="text-white">{mstcMetrics.passingRate}%</strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No exams taken in MSTC yet.</p>
            )}
          </div>

          {/* HPGE Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-arnie font-bold text-cyan-400 text-lg">HPGE (30%)</span>
              <span className="text-xs font-tech-mono text-slate-400">
                {hpgeMetrics?.totalAttempts ?? 0} Attempts
              </span>
            </div>
            {hpgeMetrics ? (
              <div className="space-y-2 pt-1 font-tech-mono text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Best Rating:</span>
                  <strong className="text-emerald-400">{hpgeMetrics.bestRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Average Rating:</span>
                  <strong className="text-cyan-400">{hpgeMetrics.averageRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Passing (≥50%):</span>
                  <strong className="text-white">{hpgeMetrics.passingRate}%</strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No exams taken in HPGE yet.</p>
            )}
          </div>

          {/* PSAD Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-arnie font-bold text-emerald-400 text-lg">PSAD (35%)</span>
              <span className="text-xs font-tech-mono text-slate-400">
                {psadMetrics?.totalAttempts ?? 0} Attempts
              </span>
            </div>
            {psadMetrics ? (
              <div className="space-y-2 pt-1 font-tech-mono text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Best Rating:</span>
                  <strong className="text-emerald-400">{psadMetrics.bestRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Average Rating:</span>
                  <strong className="text-emerald-400">{psadMetrics.averageRating.toFixed(1)}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Passing (≥50%):</span>
                  <strong className="text-white">{psadMetrics.passingRate}%</strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No exams taken in PSAD yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: ATTEMPT HISTORY TABLE */}
      <div className="space-y-4 pt-4">
        <h2 className="font-arnie text-xl font-bold text-white tracking-wide">
          Complete Exam Attempt Log
        </h2>

        {attempts.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-500">
            No attempts logged.
          </div>
        ) : (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            {/* Mobile & Tablet Card Layout (Automatically arranges for phone/tablet so badges & details never get cut or cramped) */}
            <div className="lg:hidden divide-y divide-slate-800/80">
              {attempts.map((att) => {
                const isPassed = att.ratingPercentage >= 50.0;
                const padId = att.scratchpadId || `exam_${att.subject}_${att.year}_${att.month}`;
                return (
                  <div key={att.id} className="p-4 space-y-3 hover:bg-slate-800/30 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border whitespace-nowrap shadow-sm inline-block ${
                          att.subject === 'MSTC'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : att.subject === 'HPGE'
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        }`}>
                          {att.subject}
                        </span>
                        <span className="text-[11px] font-mono text-slate-300 bg-slate-800/90 px-2 py-0.5 rounded-md border border-slate-700/80 whitespace-nowrap inline-block">
                          Attempt #{att.attemptIndexInSubject}
                        </span>
                        {isSampleAttempt(att) && (
                          <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-md border border-amber-500/30 whitespace-nowrap inline-block">
                            Demo
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-mono">
                          {att.month} {att.year}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className={`text-base font-black font-arnie ${isPassed ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {att.ratingPercentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs font-mono text-slate-300">
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Score</span>
                        <strong className="text-white">{att.score} / {att.totalQuestions}</strong>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Status</span>
                        <strong className={isPassed ? 'text-emerald-400' : 'text-rose-400'}>
                          {isPassed ? 'Passed (≥50%)' : 'Failed (<50%)'}
                        </strong>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Time Spent</span>
                        <span>{formatTime(att.timeSpentSeconds)}</span>
                      </div>
                      <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                        <span className="text-[10px] text-slate-500 block">Date</span>
                        <span className="truncate block">{formatDate(att.date)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500 font-mono">
                        Mode: {att.isInteractive ? 'Interactive Review' : 'PRC Board Simulation'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenScratchpad?.(padId)}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition-all hover:scale-105 cursor-pointer"
                        title="View and edit rough calculation sheets from this session"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Scratchpad</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (Lg and above) */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-tech-mono text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4 whitespace-nowrap">Date Taken</th>
                    <th className="p-4 whitespace-nowrap">Subject Area &amp; Attempt</th>
                    <th className="p-4 whitespace-nowrap">Board Paper</th>
                    <th className="p-4 whitespace-nowrap">Score</th>
                    <th className="p-4 whitespace-nowrap">Rating %</th>
                    <th className="p-4 whitespace-nowrap">PRC Area Status</th>
                    <th className="p-4 whitespace-nowrap">Time Spent</th>
                    <th className="p-4 whitespace-nowrap">Mode</th>
                    <th className="p-4 text-right whitespace-nowrap">Rough Sheets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-tech-mono">
                  {attempts.map((att) => {
                    const isPassed = att.ratingPercentage >= 50.0;
                    const padId = att.scratchpadId || `exam_${att.subject}_${att.year}_${att.month}`;
                    return (
                      <tr key={att.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="p-4 text-slate-300 whitespace-nowrap">
                          {formatDate(att.date)}
                        </td>
                        <td className="p-4 font-bold whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-md text-xs font-bold border whitespace-nowrap shadow-sm inline-block ${
                              att.subject === 'MSTC'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : att.subject === 'HPGE'
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            }`}>
                              {att.subject}
                            </span>
                            <span className="text-[11px] font-mono text-slate-300 bg-slate-800/90 px-2 py-0.5 rounded-md border border-slate-700/80 whitespace-nowrap inline-block">
                              Attempt #{att.attemptIndexInSubject}
                            </span>
                            {isSampleAttempt(att) && (
                              <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-md border border-amber-500/30 whitespace-nowrap inline-block">
                                Demo
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-slate-300 whitespace-nowrap">
                          {att.month} {att.year}
                        </td>
                        <td className="p-4 text-slate-200 whitespace-nowrap">
                          {att.score} / {att.totalQuestions}
                        </td>
                        <td className="p-4 font-bold text-sm whitespace-nowrap">
                          <span className={isPassed ? 'text-emerald-400' : 'text-rose-400'}>
                            {att.ratingPercentage.toFixed(1)}%
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {isPassed ? (
                            <span className="inline-flex items-center space-x-1 text-emerald-400 text-[11px] font-semibold whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Passed (≥50%)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-rose-400 text-[11px] font-semibold whitespace-nowrap">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Failed (&lt;50%)</span>
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-slate-400 whitespace-nowrap">
                          {formatTime(att.timeSpentSeconds)}
                        </td>
                        <td className="p-4 text-slate-400 text-[11px] whitespace-nowrap">
                          {att.isInteractive ? 'Interactive' : 'Simulation'}
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenScratchpad?.(padId)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition-all hover:scale-105 cursor-pointer"
                            title="View and edit rough calculation sheets from this session"
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            <span>Scratchpad</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Reset */}
      {showClearConfirm && isAdmin && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-arnie text-lg font-bold text-white">
              Reset Attempt History?
            </h3>
            <p className="text-xs text-slate-300">
              This will permanently delete all logged examination attempts and paired cycles.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs"
              >
                Yes, Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
