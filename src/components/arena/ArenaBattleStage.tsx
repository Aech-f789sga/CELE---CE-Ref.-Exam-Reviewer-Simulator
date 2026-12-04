import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Flame,
  LogOut,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { EngineeringFigure } from '../EngineeringFigure';
import { MathView } from '../MathView';
import {
  formatSkillDescription,
  getEffectiveSkillMagnitude,
  getSkillById,
  RARITY_COLORS,
} from '../../data/arenaCatalog';
import {
  classifyQuestionDifficulty,
  getArenaRoundDurationSec,
  getEffectiveRoundRemainingSec,
  opposingTeam,
  playArenaSfx,
  teamLabel,
} from '../../data/arenaCombat';
import type {
  AppraisalSnapshot,
  ArenaBattleState,
  ArenaTeam,
  ArenaTeamState,
} from '../../data/arenaTypes';
import { resolveRoomQuestions } from '../../data/livePaper';
import type { LiveRoom } from '../../data/liveRoom';
import {
  advanceArenaRoundTx,
  castArenaSkill,
  submitArenaAnswer,
} from '../../services/arenaRooms';
import { useTheme } from '../../context/ThemeContext';
import { AppraisalModal } from './AppraisalCard';

const ARENA_BACKDROP = '/src/assets/images/arena_battle_backdrop_1796095446726.jpg';
const GLITCH_CHARS = '§∆ΩΨΣЖФΞ◊░▒▓█';

function scrambleText(input: string, tick: number): string {
  return input
    .split('')
    .map((ch, idx) => {
      if (ch === ' ' || ch === '\n') return ch;
      if ((idx + tick) % 3 === 0) return ch;
      return GLITCH_CHARS[(idx * 7 + tick) % GLITCH_CHARS.length];
    })
    .join('');
}

function formatRoundClock(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface FloatingBanner {
  id: string;
  team: ArenaTeam;
  text: string;
  tone: 'damage' | 'counter' | 'heal' | 'deflect' | 'bounce';
}

interface ArenaBattleStageProps {
  room: LiveRoom;
  arenaState: ArenaBattleState;
  uid: string;
  onExit: () => void;
}

export const ArenaBattleStage: React.FC<ArenaBattleStageProps> = ({
  room,
  arenaState,
  uid,
  onExit,
}) => {
  const { themeConfig } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [inspected, setInspected] = useState<AppraisalSnapshot | null>(null);
  const [personalHint, setPersonalHint] = useState<{
    round: number;
    hintText: string;
    eliminatedOptions: string[];
  } | null>(null);
  const [revealedAnswer, setRevealedAnswer] = useState<{
    round: number;
    label: string;
  } | null>(null);
  const [castNotice, setCastNotice] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatingBanner[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const prevRedHp = useRef(arenaState.red.hp);
  const prevBlueHp = useRef(arenaState.blue.hp);
  const prevLogId = useRef<string | null>(arenaState.logs[0]?.id ?? null);
  const botActedRounds = useRef<Set<string>>(new Set());

  const questions = useMemo(() => resolveRoomQuestions(room), [room]);
  const totalQuestions = questions?.length ?? 0;
  const currentQuestion = questions?.[arenaState.roundIndex];
  const nextQuestionSubject = questions?.[arenaState.roundIndex + 1]?.subject ?? null;
  const me = arenaState.players[uid];
  const myTeamKey: ArenaTeam = me?.team ?? 'red';
  const enemyTeamKey: ArenaTeam = opposingTeam(myTeamKey);
  const myTeam = arenaState[myTeamKey];
  const enemyTeam = arenaState[enemyTeamKey];
  const isHost = room.hostId === uid;

  // High-frequency tick for glitch animation & accelerated enemy clock
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  // Detect HP deltas & log events for floating combat numbers + audio SFX
  useEffect(() => {
    const redDelta = arenaState.red.hp - prevRedHp.current;
    const blueDelta = arenaState.blue.hp - prevBlueHp.current;
    prevRedHp.current = arenaState.red.hp;
    prevBlueHp.current = arenaState.blue.hp;

    const latestLog = arenaState.logs[0];
    if (latestLog && latestLog.id !== prevLogId.current) {
      prevLogId.current = latestLog.id;
      if (latestLog.kind === 'counter') playArenaSfx('counter', soundEnabled);
      else if (latestLog.kind === 'strike') playArenaSfx('strike', soundEnabled);
      else if (latestLog.kind === 'miss') playArenaSfx('miss', soundEnabled);
      else if (latestLog.kind === 'deflect') playArenaSfx('deflect', soundEnabled);
      else if (latestLog.kind === 'skill') playArenaSfx('skill', soundEnabled);
    }

    const spawned: FloatingBanner[] = [];
    if (redDelta < 0) {
      spawned.push({
        id: `fl_r_${Date.now()}`,
        team: 'red',
        text: `${redDelta} HP`,
        tone: latestLog?.kind === 'counter' ? 'counter' : 'damage',
      });
    } else if (redDelta > 0) {
      spawned.push({
        id: `fl_rh_${Date.now()}`,
        team: 'red',
        text: `+${redDelta} HP`,
        tone: 'heal',
      });
    }
    if (blueDelta < 0) {
      spawned.push({
        id: `fl_b_${Date.now()}`,
        team: 'blue',
        text: `${blueDelta} HP`,
        tone: latestLog?.kind === 'counter' ? 'counter' : 'damage',
      });
    } else if (blueDelta > 0) {
      spawned.push({
        id: `fl_bh_${Date.now()}`,
        team: 'blue',
        text: `+${blueDelta} HP`,
        tone: 'heal',
      });
    }

    if (spawned.length > 0) {
      setFloats((prev) => [...prev.slice(-4), ...spawned]);
      window.setTimeout(() => {
        setFloats((prev) =>
          prev.filter((item) => !spawned.some((s) => s.id === item.id))
        );
      }, 1500);
    }
  }, [arenaState.red.hp, arenaState.blue.hp, arenaState.logs, soundEnabled]);

  // Clear transient notices and stale round hints only when the round advances
  useEffect(() => {
    setCastNotice(null);
    setPersonalHint((prev) => (prev && prev.round !== arenaState.roundIndex ? null : prev));
    setRevealedAnswer((prev) => (prev && prev.round !== arenaState.roundIndex ? null : prev));
  }, [arenaState.roundIndex]);

  // Compute monotonic round timer using subject pacing (PSAD/HPGE 4.8m, MSTC 4.0m) + Clock Haste
  const effectiveRoundDurationSec = currentQuestion
    ? getArenaRoundDurationSec(currentQuestion.subject)
    : arenaState.roundDurationSec;
  const isClockHasted = myTeam.clockHasteUntil > now;
  const roundRemainingSec = getEffectiveRoundRemainingSec(
    effectiveRoundDurationSec,
    arenaState.roundStartedAt,
    myTeam,
    now
  );

  const roundClaimed = arenaState.roundClaimedBy !== null;
  const clockExpired = roundRemainingSec <= 0;
  const currentRoundIndex = arenaState.roundIndex;

  // Advance round after a win, sweep, all-acted, or STALEMATE (both teams missed).
  // Kept strictly free of `roundRemainingSec` and `questions` array refs so 250ms ticks never cancel the advance timer.
  useEffect(() => {
    if (arenaState.status !== 'live' || totalQuestions <= 0 || !roundClaimed) {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const tryAdvance = () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      void advanceArenaRoundTx(
        room.code,
        totalQuestions,
        currentRoundIndex,
        nextQuestionSubject
      ).finally(() => {
        inFlight = false;
      });
    };

    const initialDelayMs = isHost ? 1500 : 4500;
    const startTimer = window.setTimeout(tryAdvance, initialDelayMs);
    const retryTimer = window.setInterval(tryAdvance, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearInterval(retryTimer);
    };
  }, [
    isHost,
    arenaState.status,
    roundClaimed,
    currentRoundIndex,
    totalQuestions,
    nextQuestionSubject,
    room.code,
  ]);

  // Advance round when the round clock expires without closing yet
  useEffect(() => {
    if (
      arenaState.status !== 'live' ||
      totalQuestions <= 0 ||
      roundClaimed ||
      !clockExpired
    ) {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const tryAdvance = () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      void advanceArenaRoundTx(
        room.code,
        totalQuestions,
        currentRoundIndex,
        nextQuestionSubject
      ).finally(() => {
        inFlight = false;
      });
    };

    const startTimer = isHost
      ? window.setTimeout(tryAdvance, 0)
      : window.setTimeout(tryAdvance, 3000);
    const retryTimer = window.setInterval(tryAdvance, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearInterval(retryTimer);
    };
  }, [
    isHost,
    arenaState.status,
    roundClaimed,
    clockExpired,
    currentRoundIndex,
    totalQuestions,
    nextQuestionSubject,
    room.code,
  ]);

  // Host AI Guild Bot Director: bots think, cast tactical skills, and answer!
  useEffect(() => {
    if (!isHost || arenaState.status !== 'live' || !currentQuestion) return;
    if (roundClaimed) return;

    const roundResults = arenaState.roundPlayerResults ?? {};
    const bots = Object.values(arenaState.players).filter((p) => p.isBot);
    if (bots.length === 0) return;

    const timers: number[] = [];
    for (const bot of bots) {
      const botKey = `${arenaState.roundIndex}:${bot.uid}`;
      if (botActedRounds.current.has(botKey)) continue;
      if (roundResults[bot.uid] !== undefined) continue;

      const teamState = arenaState[bot.team];
      if (teamState.lockedOutRound === arenaState.roundIndex) continue;

      const diff = bot.botDifficulty ?? 'Veteran';
      const baseDelay =
        diff === 'Grandmaster' ? 10000 : diff === 'Veteran' ? 16000 : 24000;
      const uidHash = Array.from(bot.uid).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 0);
      const jitter = (uidHash % 7) * 850 + (bot.team === 'blue' ? 425 : 0);
      const glitchPenalty = teamState.glitchedUntil > Date.now() ? 4000 : 0;

      const skillTargetAt =
        arenaState.roundStartedAt + Math.max(2200, baseDelay * 0.4 + jitter * 0.5);
      const skillWaitMs = Math.max(500, skillTargetAt - Date.now());

      // Bot occasionally casts a skill early in the round (respecting Silence)
      const skillTimer = window.setTimeout(() => {
        if (Math.random() < 0.55) {
          const silencedNow = teamState.silencedUntil > Date.now();
          const usable = bot.appraisal.equippedSkills.find((s) => {
            const def = getSkillById(s.id);
            if (!def) return false;
            if (
              silencedNow &&
              def.effectType !== 'CLEANSE_TEAM' &&
              def.effectType !== 'STASIS_GUARD'
            ) {
              return false;
            }
            const cd = bot.cooldowns[s.id] ?? 0;
            return bot.mp >= def.manaCost && cd <= arenaState.roundIndex;
          });
          if (usable) {
            void castArenaSkill(room.code, bot.uid, usable.id, currentQuestion).catch(
              () => undefined
            );
          }
        }
      }, skillWaitMs);
      timers.push(skillTimer);

      // Bot attempts answer anchored to roundStartedAt so teammate/enemy actions never reset bot timers
      const answerTargetAt =
        arenaState.roundStartedAt + baseDelay + jitter + glitchPenalty;
      const answerWaitMs = Math.max(600, answerTargetAt - Date.now());
      const answerTimer = window.setTimeout(() => {
        if (botActedRounds.current.has(botKey)) return;
        botActedRounds.current.add(botKey);

        const accuracy =
          diff === 'Grandmaster' ? 0.86 : diff === 'Veteran' ? 0.72 : 0.54;
        const pickCorrect = Math.random() < accuracy;
        const wrongChoices = currentQuestion.options
          .map((o) => o.label)
          .filter((l) => l !== currentQuestion.correctAnswer);
        const chosen = pickCorrect
          ? currentQuestion.correctAnswer
          : wrongChoices[Math.floor(Math.random() * wrongChoices.length)] ?? 'A';

        void submitArenaAnswer(room.code, bot.uid, chosen, currentQuestion).catch(
          () => undefined
        );
      }, answerWaitMs);
      timers.push(answerTimer);
    }

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
    // Intentionally omit arenaState.players & roundPlayerResults so teammate/enemy answers don't reset other bots' timers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isHost,
    arenaState.status,
    arenaState.roundIndex,
    arenaState.roundStartedAt,
    roundClaimed,
    arenaState.red.lockedOutRound,
    arenaState.blue.lockedOutRound,
    currentQuestion?.id,
    room.code,
  ]);

  if (!questions || !currentQuestion) {
    return (
      <div
        className="themed-card mx-auto max-w-xl rounded-2xl border p-6 text-center"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: `${themeConfig.accent}66` }}
      >
        <AlertTriangle className="mx-auto h-7 w-7" style={{ color: themeConfig.accent }} />
        <h3 className="mt-2 font-guild text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
          Unable to load match paper
        </h3>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
          style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
        >
          Back to Rooms
        </button>
      </div>
    );
  }

  const diffInfo = classifyQuestionDifficulty(currentQuestion);
  const isGlitched = myTeam.glitchedUntil > now;
  const glitchSeconds = Math.max(
    0,
    Math.ceil((myTeam.glitchedUntil - now) / 1000)
  );
  const isScrambled = (myTeam.scrambleUntil ?? 0) > now;
  const scrambleSeconds = Math.max(
    0,
    Math.ceil(((myTeam.scrambleUntil ?? 0) - now) / 1000)
  );
  const isSilenced = myTeam.silencedUntil > now;
  const isTeamLockedOut = myTeam.lockedOutRound === arenaState.roundIndex;
  const roundResults = arenaState.roundPlayerResults ?? {};
  const myRoundAttempt = roundResults[uid] ?? null;
  const hasActedThisRound = myRoundAttempt !== null;
  const roundResolved = arenaState.roundClaimedBy !== null;

  const displayedOptions = useMemo(() => {
    const opts = currentQuestion.options;
    if (!isScrambled || opts.length <= 1) return opts;
    const copy = [...opts];
    let seed = (arenaState.roundIndex + 1) * 97 + ((myTeam.scrambleUntil ?? 0) % 997);
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [currentQuestion.options, isScrambled, arenaState.roundIndex, myTeam.scrambleUntil]);

  // Combine personal eliminated options + team ally hint eliminated options
  const activeHintText =
    (myTeam.allyHintRound === arenaState.roundIndex ? myTeam.allyHintText : null) ??
    (personalHint?.round === arenaState.roundIndex ? personalHint.hintText : null);

  const eliminatedSet = new Set<string>([
    ...(myTeam.allyHintRound === arenaState.roundIndex
      ? myTeam.allyEliminatedOptions
      : []),
    ...(personalHint?.round === arenaState.roundIndex
      ? personalHint.eliminatedOptions
      : []),
  ]);

  const oracleLabel =
    revealedAnswer?.round === arenaState.roundIndex ? revealedAnswer.label : null;

  const handleAnswer = async (label: string) => {
    if (!me || isTeamLockedOut || hasActedThisRound || roundResolved || submitting) return;
    setSubmitting(true);
    try {
      await submitArenaAnswer(room.code, uid, label, currentQuestion);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCastSkill = async (skillId: string) => {
    if (!me || roundResolved) return;
    setCastNotice(null);
    const res = await castArenaSkill(room.code, uid, skillId, currentQuestion);
    if (res.error) {
      setCastNotice(res.error);
      return;
    }
    if (res.personalHint) {
      setPersonalHint({
        round: arenaState.roundIndex,
        ...res.personalHint,
      });
    }
    if (res.revealedAnswer) {
      setRevealedAnswer({
        round: arenaState.roundIndex,
        label: res.revealedAnswer,
      });
    }
  };

  const renderTeamHud = (teamKey: ArenaTeam, teamState: ArenaTeamState) => {
    const isRed = teamKey === 'red';
    const members = Object.values(arenaState.players).filter((p) => p.team === teamKey);
    const hpPct = Math.max(0, Math.min(100, Math.round((teamState.hp / Math.max(1, teamState.maxHp)) * 100)));
    const teamFloats = floats.filter((f) => f.team === teamKey);

    return (
      <div
        className="themed-card relative rounded-2xl border p-4"
        style={{
          backgroundColor: themeConfig.bgCard,
          borderColor: isRed ? 'rgba(244, 63, 94, 0.45)' : 'rgba(14, 165, 233, 0.45)',
        }}
      >
        {/* Floating damage/heal popups */}
        {teamFloats.map((fl) => (
          <span
            key={fl.id}
            className={`animate-arena-float pointer-events-none absolute right-4 top-2 z-20 font-tech-mono text-base font-extrabold tabular-nums ${
              fl.tone === 'heal'
                ? 'text-emerald-400'
                : fl.tone === 'counter'
                ? 'text-amber-400'
                : 'text-rose-400'
            }`}
          >
            {fl.text}
          </span>
        ))}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isRed ? (
              <Swords className="h-4 w-4 text-rose-400" />
            ) : (
              <Shield className="h-4 w-4 text-sky-400" />
            )}
            <span
              className={`font-guild text-sm font-bold ${
                isRed ? 'text-rose-400' : 'text-sky-400'
              }`}
            >
              {teamLabel(teamKey)}
              {teamKey === myTeamKey ? ' (Your Team)' : ''}
            </span>
          </div>
          <span className="font-tech-mono text-xs font-bold tabular-nums" style={{ color: themeConfig.textPrimary }}>
            HP: {teamState.hp}/{teamState.maxHp}
            {teamState.barrierHp > 0 ? ` (+${teamState.barrierHp} Shield)` : ''}
          </span>
        </div>

        {/* HP Bar */}
        <div
          className="mt-2 h-3 w-full overflow-hidden rounded-md"
          style={{ backgroundColor: themeConfig.bgCardSubtle }}
        >
          <div
            className={`h-full transition-all duration-300 ${
              isRed ? 'bg-rose-500' : 'bg-sky-500'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>

        {/* Active Status Indicators (explicit text labels, never color-only) */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]" style={{ color: themeConfig.textSecondary }}>
          {teamState.lockedOutRound === arenaState.roundIndex && (
            <span className="font-semibold text-rose-400">Locked Out This Round</span>
          )}
          {teamState.counterMultiplier > 1.01 && (
            <span className="font-semibold text-amber-400">
              Counter-Attack Ready ({teamState.counterMultiplier}x)
            </span>
          )}
          {teamState.deflectPct > 0 && (
            <span className="text-emerald-400">Deflect {teamState.deflectPct}%</span>
          )}
          {(teamState.deflectHealPct ?? 0) > 0 && (
            <span className="text-emerald-300">Aegis Heal {teamState.deflectHealPct}%</span>
          )}
          {teamState.bouncePct > 0 && (
            <span className="text-violet-400">Mirror Bounce {teamState.bouncePct}%</span>
          )}
          {(teamState.lifestealPct ?? 0) > 0 && (
            <span className="text-rose-300">Lifesteal {teamState.lifestealPct}%</span>
          )}
          {(teamState.burnDamage ?? 0) > 0 && (
            <span className="text-orange-400">Burn DoT {teamState.burnDamage}/rnd</span>
          )}
          {teamState.glitchedUntil > now && (
            <span className="text-fuchsia-400">Question Glitched</span>
          )}
          {(teamState.scrambleUntil ?? 0) > now && (
            <span className="text-purple-400">Options Scrambled</span>
          )}
          {teamState.clockHasteUntil > now && (
            <span className="text-amber-400">
              Clock Hasted ({teamState.clockHasteFactor.toFixed(1)}x)
            </span>
          )}
          {teamState.silencedUntil > now && (
            <span className="text-rose-400">Silenced</span>
          )}
        </div>

        {/* Clickable Appraisal Roster */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {members.map((m) => {
            const attempt = roundResults[m.uid];
            return (
              <button
                key={m.uid}
                type="button"
                onClick={() => setInspected(m.appraisal)}
                className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] transition-opacity hover:opacity-85 cursor-pointer"
                style={{
                  backgroundColor: themeConfig.bgCardSubtle,
                  borderColor: themeConfig.border,
                  color: themeConfig.textPrimary,
                }}
              >
                <span className="font-guild font-bold" style={{ color: themeConfig.accent }}>
                  {m.appraisal.rankTier}
                </span>
                <span className="max-w-[110px] truncate">{m.name}</span>
                {attempt === 'correct' ? (
                  <span className="rounded bg-emerald-500/20 px-1 py-px font-tech-mono text-[9px] font-bold text-emerald-400">
                    HIT
                  </span>
                ) : attempt === 'wrong' ? (
                  <span className="rounded bg-rose-500/20 px-1 py-px font-tech-mono text-[9px] font-bold text-rose-400">
                    MISS
                  </span>
                ) : null}
                <Eye className="h-3 w-3" style={{ color: themeConfig.textMuted }} />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* Top Arena Bar */}
      <div
        className="themed-card relative overflow-hidden rounded-2xl border px-5 py-3"
        style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
      >
        <img
          src={ARENA_BACKDROP}
          alt="Guild Arena Colosseum"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            themeConfig.category === 'light' ? 'opacity-10' : 'opacity-20'
          }`}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs" style={{ color: themeConfig.textSecondary }}>
            <span className="font-guild text-sm font-bold" style={{ color: themeConfig.textPrimary }}>
              Guild Arena · Round {arenaState.roundIndex + 1}/{totalQuestions}
            </span>
            <span>·</span>
            <span className="font-tech-mono tabular-nums" style={{ color: themeConfig.accent }}>
              {diffInfo.tier} ({diffInfo.baseDamage} Base DMG)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`font-tech-mono text-sm font-bold tabular-nums ${
                isClockHasted
                  ? 'text-rose-400'
                  : roundRemainingSec <= 15
                  ? 'text-amber-400'
                  : ''
              }`}
              style={
                !isClockHasted && roundRemainingSec > 15
                  ? { color: themeConfig.textPrimary }
                  : undefined
              }
            >
              {formatRoundClock(roundRemainingSec)} {isClockHasted ? '(HASTED)' : ''}
            </span>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="rounded-lg border p-1.5 transition-opacity hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: themeConfig.bgCardSubtle,
                borderColor: themeConfig.border,
                color: themeConfig.textSecondary,
              }}
              title={soundEnabled ? 'Mute battle sound effects' : 'Enable sound effects'}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85 cursor-pointer"
              style={{
                backgroundColor: themeConfig.bgCardSubtle,
                borderColor: themeConfig.border,
                color: themeConfig.textSecondary,
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        </div>
      </div>

      {/* Dual Team Health HUD */}
      <div className="grid gap-4 md:grid-cols-2">
        {renderTeamHud('red', arenaState.red)}
        {renderTeamHud('blue', arenaState.blue)}
      </div>

      {/* Center Stage: Shared Question + Combat Chronicle */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Shared Question Card (2 cols) */}
        <div
          className="themed-card relative rounded-2xl border p-5 lg:col-span-2"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          {/* Glitch / Scramble Veil Overlays */}
          {isGlitched && !roundResolved && (
            <div className="mb-4 rounded-xl border border-fuchsia-500/60 bg-fuchsia-950/40 px-4 py-3 text-xs text-fuchsia-200">
              <p className="font-bold">
                Prompt Glitched by Enemy Sabotage — Clearing in {glitchSeconds}s
              </p>
              <p className="mt-0.5 text-fuchsia-300/80">
                Cleanse skills immediately dispel prompt corruption.
              </p>
            </div>
          )}
          {isScrambled && !roundResolved && (
            <div className="mb-4 rounded-xl border border-purple-500/60 bg-purple-950/35 px-4 py-2.5 text-xs text-purple-200">
              <p className="font-bold">
                Options Scrambled by Enemy Labyrinth Cipher — Clearing in {scrambleSeconds}s
              </p>
              <p className="mt-0.5 text-purple-300/80">
                Choice order and letter tags are concealed until cleansed or expired.
              </p>
            </div>
          )}

          {/* Round Claim Banner */}
          {arenaState.roundSummaryText && (
            <div
              className="mb-4 rounded-xl border px-4 py-2.5 text-xs font-semibold"
              style={{
                borderColor: `${themeConfig.accent}66`,
                backgroundColor: themeConfig.accentBadge,
                color: themeConfig.accent,
              }}
            >
              {arenaState.roundSummaryText}
            </div>
          )}

          {/* Counter-Attack / Lockout / Acted Notices */}
          {!roundResolved && isTeamLockedOut && (
            <div className="mb-4 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
              Your team is locked out for this question! Wait for the next round.
            </div>
          )}
          {!roundResolved && !isTeamLockedOut && hasActedThisRound && (
            <div
              className="mb-4 rounded-xl border px-4 py-2.5 text-xs font-semibold"
              style={{
                borderColor: `${themeConfig.accent}55`,
                backgroundColor: themeConfig.bgCardSubtle,
                color: themeConfig.textPrimary,
              }}
            >
              {myRoundAttempt === 'correct'
                ? 'Strike landed! Waiting for remaining teammates and opponents to finish this round…'
                : 'You missed this item (0 DMG) and granted the enemy team a Counter-Attack! Waiting for remaining combatants…'}
            </div>
          )}
          {!roundResolved && !isTeamLockedOut && myTeam.counterMultiplier > 1.01 && (
            <div
              className="mb-4 rounded-xl border px-4 py-2.5 text-xs font-bold"
              style={{
                borderColor: `${themeConfig.accent}88`,
                backgroundColor: themeConfig.accentBadge,
                color: themeConfig.accent,
              }}
            >
              Enemy Missed — Answer correctly now for a {myTeam.counterMultiplier}x Counter-Attack!
            </div>
          )}

          {/* Active Hint / Oracle Banner */}
          {activeHintText && !roundResolved && (
            <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
              <span className="font-semibold">Scholar Hint: </span>
              {activeHintText}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: themeConfig.textMuted }}>
            <span>
              {currentQuestion.subject} · {currentQuestion.category}
            </span>
            <span className="font-tech-mono tabular-nums">
              Item #{arenaState.roundIndex + 1}
            </span>
          </div>

          <div className="mt-3 text-[15px] leading-relaxed" style={{ color: themeConfig.textPrimary }}>
            {isGlitched ? (
              <p className="font-tech-mono text-sm tracking-wider text-fuchsia-400 select-none">
                {scrambleText(currentQuestion.text, Math.floor(now / 250))}
              </p>
            ) : (
              <MathView text={currentQuestion.text} style={{ color: themeConfig.textPrimary }} />
            )}
          </div>

          {!isGlitched && currentQuestion.figureSvg && (
            <div className="mt-4">
              <EngineeringFigure
                figureSvg={currentQuestion.figureSvg}
                figureCaption={currentQuestion.figureCaption}
              />
            </div>
          )}

          {/* Combat Answer Options */}
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {displayedOptions.map((opt) => {
              const eliminated = eliminatedSet.has(opt.label);
              const isOracle = oracleLabel === opt.label;
              const disabled =
                isTeamLockedOut ||
                hasActedThisRound ||
                roundResolved ||
                submitting ||
                eliminated ||
                isGlitched;
              return (
                <button
                  key={opt.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleAnswer(opt.label)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    isOracle
                      ? 'border-yellow-400 bg-yellow-500/15'
                      : eliminated
                      ? 'line-through opacity-45'
                      : ''
                  } disabled:cursor-not-allowed`}
                  style={
                    isOracle
                      ? { color: themeConfig.textPrimary }
                      : {
                          backgroundColor: themeConfig.bgCardSubtle,
                          borderColor: themeConfig.border,
                          color: themeConfig.textPrimary,
                        }
                  }
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-tech-mono text-xs font-bold ${
                      isOracle ? 'border-yellow-400 bg-yellow-400 text-slate-950' : ''
                    }`}
                    style={
                      isOracle
                        ? undefined
                        : {
                            backgroundColor: themeConfig.bgCard,
                            borderColor: themeConfig.border,
                            color: themeConfig.accent,
                          }
                    }
                  >
                    {isScrambled && !isOracle ? '✦' : opt.label}
                  </span>
                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    {isGlitched ? (
                      <span className="font-tech-mono text-xs text-fuchsia-400">
                        {scrambleText(opt.text, Math.floor(now / 250))}
                      </span>
                    ) : (
                      <MathView text={opt.text} style={{ color: themeConfig.textPrimary }} />
                    )}
                    {isOracle && (
                      <p className="mt-1 text-[11px] font-semibold text-yellow-400">
                        Oracle True Sight Answer
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Turn-by-Turn Battle Chronicle (1 col) */}
        <div
          className="themed-card flex flex-col rounded-2xl border p-4"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <h3
            className="flex items-center gap-1.5 border-b pb-2.5 font-guild text-sm font-bold"
            style={{ borderColor: themeConfig.border, color: themeConfig.textPrimary }}
          >
            <Flame className="h-4 w-4" style={{ color: themeConfig.accent }} />
            Battle Chronicle
          </h3>
          <div className="mt-2.5 flex-1 space-y-2 overflow-y-auto max-h-[340px] pr-1">
            {arenaState.logs.length === 0 ? (
              <p className="py-8 text-center text-xs" style={{ color: themeConfig.textMuted }}>
                First correct answer deals automatic strike damage.
              </p>
            ) : (
              arenaState.logs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: themeConfig.bgCardSubtle,
                    borderColor: themeConfig.border,
                  }}
                >
                  <p className="font-tech-mono text-[10px]" style={{ color: themeConfig.textMuted }}>
                    Round {entry.round} ·{' '}
                    <span
                      className={
                        entry.team === 'red'
                          ? 'text-rose-400'
                          : entry.team === 'blue'
                          ? 'text-sky-400'
                          : ''
                      }
                      style={entry.team === 'neutral' ? { color: themeConfig.accent } : undefined}
                    >
                      {entry.team === 'neutral' ? 'Arbiter' : teamLabel(entry.team)}
                    </span>
                  </p>
                  <p className="mt-0.5 leading-snug" style={{ color: themeConfig.textPrimary }}>
                    {entry.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom 4-Skill Active Battle Bar (Mana + Cooldowns + Off-Role 50% indicator) */}
      {me && (
        <div
          className="themed-card rounded-2xl border p-4"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                <Zap className="h-4 w-4" />
                Mana Pool:
              </span>
              <div
                className="h-2.5 w-40 overflow-hidden rounded-md"
                style={{ backgroundColor: themeConfig.bgCardSubtle }}
              >
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((me.mp / Math.max(1, me.maxMp)) * 100))}%`,
                  }}
                />
              </div>
              <span className="font-tech-mono text-xs font-bold tabular-nums text-sky-400">
                {me.mp}/{me.maxMp} MP
              </span>
            </div>

            {castNotice && (
              <span className="text-xs font-medium text-rose-400">{castNotice}</span>
            )}
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {me.appraisal.equippedSkills.map((slot) => {
              const def = getSkillById(slot.id);
              if (!def) return null;
              const eff = getEffectiveSkillMagnitude(
                def,
                me.appraisal.roleId,
                slot.level
              );
              const readyAt = me.cooldowns[slot.id] ?? 0;
              const onCd = Math.max(0, readyAt - arenaState.roundIndex);
              const manaCost =
                me.appraisal.roleId === 'support' &&
                (def.effectType === 'HINT_ALLIES' || def.effectType === 'TEAM_HEAL')
                  ? Math.max(4, Math.round(def.manaCost * 0.85))
                  : def.manaCost;
              const canCast =
                !roundResolved &&
                onCd === 0 &&
                me.mp >= manaCost &&
                (!isSilenced || def.effectType === 'CLEANSE_TEAM');
              const c = RARITY_COLORS[def.rarity];

              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={!canCast}
                  onClick={() => void handleCastSkill(slot.id)}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    canCast ? `${c.border} ${c.bg}` : 'opacity-50'
                  } disabled:cursor-not-allowed`}
                  style={
                    canCast
                      ? undefined
                      : {
                          backgroundColor: themeConfig.bgCardSubtle,
                          borderColor: themeConfig.border,
                        }
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-xs font-bold" style={{ color: themeConfig.textPrimary }}>
                      {def.name}
                    </span>
                    <span className="font-tech-mono text-[11px] tabular-nums text-sky-400 shrink-0">
                      {manaCost} MP
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px]" style={{ color: themeConfig.textSecondary }}>
                    {formatSkillDescription(def, me.appraisal.roleId, slot.level)}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10.5px] font-tech-mono tabular-nums">
                    <span className={c.text}>
                      {def.rarity} · Lv.{slot.level}
                      {eff.isOffRole && (
                        <span className="ml-1 inline-flex items-center gap-0.5 text-rose-400">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          50% Off-Role
                        </span>
                      )}
                    </span>
                    <span className={onCd > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                      {onCd > 0 ? `CD ${onCd}r` : 'Ready'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <AppraisalModal snapshot={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
