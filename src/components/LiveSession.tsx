/**
 * Phase routing for a live room (Co-op, Versus, and Guild Arena 2-Team RPG).
 */
import { useEffect, useState } from 'react';
import { Loader2, LogOut, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLiveRoom } from '../hooks/useLiveRoom';
import { leaveRoom } from '../services/liveRooms';
import { loadAdventurerProfile } from '../services/arenaProfile';
import { joinOrSyncArenaPlayer, leaveArenaLobbyPlayer } from '../services/arenaRooms';
import { loadTermBook } from '../services/formulaCards';
import { termBookReady } from '../data/livePaper';
import { roomTitle } from '../data/liveRoom';
import type { AdventurerProfile } from '../data/arenaTypes';
import { LiveHub } from './LiveHub';
import { LiveLobby } from './LiveLobby';
import { LiveExam } from './LiveExam';
import { LiveResults } from './LiveResults';
import { GuildSanctumModal } from './arena/GuildSanctumModal';
import { ArenaLobbyView } from './arena/ArenaLobbyView';
import { ArenaAppraisalIntro } from './arena/ArenaAppraisalIntro';
import { ArenaBattleStage } from './arena/ArenaBattleStage';
import { ArenaResultsView } from './arena/ArenaResultsView';

interface Props {
  onExit: () => void;
  /** Admin has closed multiplayer to reviewees. The gate sits here, at the
   *  hub, rather than in App: a room already in progress keeps its screen. */
  locked?: boolean;
  onActivityChange?: (detail: string | undefined) => void;
}

export function LiveSession({ onExit, locked = false, onActivityChange }: Props) {
  return (
    <div className="space-y-3">
      <BetaStrip />
      <LiveSessionBody onExit={onExit} locked={locked} onActivityChange={onActivityChange} />
    </div>
  );
}

function BetaStrip() {
  const { themeConfig } = useTheme();
  return (
    <div
      className="themed-card mx-auto flex max-w-5xl items-start gap-2 rounded-xl border px-3 py-2"
      style={{
        borderColor: `${themeConfig.accent}55`,
        backgroundColor: themeConfig.accentBadge,
      }}
    >
      <span
        className="mt-0.5 shrink-0 rounded px-1.5 py-px text-[9px] font-black uppercase tracking-wider"
        style={{
          backgroundColor: themeConfig.accent,
          color: themeConfig.accentText,
        }}
      >
        Beta
      </span>
      <p className="text-[11px] leading-relaxed" style={{ color: themeConfig.textPrimary }}>
        Multiplayer is in development. Rooms are peer-run — the host&apos;s browser keeps the clock
        and standings. Guild Arena battles award +1 Skill Point per win to upgrade your Skill Tree.
      </p>
    </div>
  );
}

function LiveSessionBody({ onExit, locked = false, onActivityChange }: Props) {
  const { user, profile } = useAuth();
  const { themeConfig } = useTheme();
  const uid = user?.uid ?? profile?.uid;
  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Reviewee';

  const [code, setCode] = useState<string | null>(null);
  const [adventurerProfile, setAdventurerProfile] = useState<AdventurerProfile | null>(null);
  const [sanctumOpen, setSanctumOpen] = useState(false);
  const [termBookLoaded, setTermBookLoaded] = useState<boolean>(() => termBookReady());

  const live = useLiveRoom(code, uid);
  const isTermsRoom = live.room?.config.kind === 'terms';

  useEffect(() => {
    if (!onActivityChange) return;
    if (locked && !code) {
      onActivityChange('Multiplayer Hub (Locked)');
      return;
    }
    if (!code || !live.room) {
      onActivityChange('Multiplayer Hub (Create / Join Room)');
      return;
    }
    const modeLabel =
      live.room.mode === 'arena'
        ? 'Guild Arena'
        : live.room.mode === 'versus'
        ? 'Versus'
        : 'Co-op';
    const phaseLabel =
      live.room.phase === 'lobby'
        ? 'Lobby'
        : live.room.phase === 'appraisal'
        ? 'Appraisal'
        : live.room.phase === 'live'
        ? 'Live Match'
        : 'Results';
    const title = roomTitle(live.room);
    onActivityChange(`${modeLabel} · ${phaseLabel} · ${title}`);
  }, [onActivityChange, locked, code, live.room]);

  useEffect(() => {
    if (!isTermsRoom) return;
    if (termBookReady()) {
      setTermBookLoaded(true);
      return;
    }
    let cancelled = false;
    void loadTermBook()
      .then(() => {
        if (!cancelled) setTermBookLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setTermBookLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isTermsRoom]);

  // Hydrate Adventurer RPG profile whenever signed-in UID resolves
  useEffect(() => {
    if (!uid) {
      setAdventurerProfile(null);
      return;
    }
    let cancelled = false;
    void loadAdventurerProfile(uid, displayName).then((rpg) => {
      if (!cancelled) setAdventurerProfile(rpg);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, displayName]);

  // Keep local player's Appraisal synced into the Arena lobby whenever they edit Sanctum build
  useEffect(() => {
    if (
      !code ||
      !uid ||
      !adventurerProfile ||
      !live.room ||
      live.room.mode !== 'arena' ||
      live.room.phase !== 'lobby'
    ) {
      return;
    }
    void joinOrSyncArenaPlayer(code, adventurerProfile, live.room.hostId === uid);
  }, [code, uid, adventurerProfile, live.room?.mode, live.room?.phase, live.room?.hostId]);

  const leaveCurrentRoom = async () => {
    if (code && uid && live.room) {
      if (
        live.room.mode === 'arena' &&
        live.room.phase === 'lobby' &&
        live.room.hostId !== uid
      ) {
        await leaveArenaLobbyPlayer(code, uid).catch(() => {});
      }
      await leaveRoom(code, uid, live.room.hostId === uid, live.room.phase).catch(() => {});
    }
    setCode(null);
  };

  return (
    <>
      {!code ? (
        /* Only the hub is gated. Once a code is set the room owns the screen,
           so closing the feature mid-paper does not evict its players. */
        locked ? (
          <div
            className="themed-card mx-auto max-w-md rounded-3xl border p-8 text-center"
            style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
          >
            <Lock className="mx-auto h-8 w-8" style={{ color: themeConfig.textMuted }} />
            <h2 className="mt-3 font-arnie text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
              Multiplayer is locked
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
              The administrator has paused live rooms. Nobody can create or join one until it is
              opened again. A room already in progress is unaffected.
            </p>
            <button
              type="button"
              onClick={onExit}
              className="mt-5 rounded-xl px-4 py-2 text-[11px] font-bold transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
            >
              Back to Exam Portal
            </button>
          </div>
        ) : (
          <LiveHub
            onJoined={(joined) => setCode(joined)}
            onExit={onExit}
            adventurerProfile={adventurerProfile}
            onOpenSanctum={() => setSanctumOpen(true)}
          />
        )
      ) : live.loading ? (
        <div
          className="flex min-h-[40vh] items-center justify-center gap-2 text-[12.5px]"
          style={{ color: themeConfig.textSecondary }}
        >
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: themeConfig.accent }} />
          Opening room {code}…
        </div>
      ) : live.gone || !live.room ? (
        <div
          className="themed-card mx-auto max-w-md rounded-3xl border p-8 text-center"
          style={{ backgroundColor: themeConfig.bgCard, borderColor: themeConfig.border }}
        >
          <LogOut className="mx-auto h-8 w-8" style={{ color: themeConfig.textMuted }} />
          <h2 className="mt-3 font-arnie text-lg font-bold" style={{ color: themeConfig.textPrimary }}>
            This room is closed
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed" style={{ color: themeConfig.textSecondary }}>
            The host closed it, or it timed out after everyone left. Nothing else is affected.
          </p>
          <button
            type="button"
            onClick={() => setCode(null)}
            className="mt-4 rounded-xl px-4 py-2 text-[12px] font-bold transition-opacity hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: themeConfig.accent, color: themeConfig.accentText }}
          >
            Back to rooms
          </button>
        </div>
      ) : isTermsRoom && !termBookReady() && !termBookLoaded ? (
        <div
          className="flex min-h-[40vh] items-center justify-center gap-2 text-[12.5px]"
          style={{ color: themeConfig.textSecondary }}
        >
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: themeConfig.accent }} />
          Loading Term Quiz definitions…
        </div>
      ) : live.room.mode === 'arena' ? (
        !live.arenaState || !adventurerProfile ? (
          <div
            className="flex min-h-[40vh] items-center justify-center gap-2 text-[12.5px]"
            style={{ color: themeConfig.textSecondary }}
          >
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: themeConfig.accent }} />
            Syncing Guild Arena room {live.room.code}…
          </div>
        ) : live.room.phase === 'lobby' ? (
          <ArenaLobbyView
            room={live.room}
            arenaState={live.arenaState}
            profile={adventurerProfile}
            onOpenSanctum={() => setSanctumOpen(true)}
            onLeave={() => void leaveCurrentRoom()}
          />
        ) : live.room.phase === 'appraisal' ? (
          <ArenaAppraisalIntro
            roomCode={live.room.code}
            isHost={live.room.hostId === uid}
            arenaState={live.arenaState}
          />
        ) : live.room.phase === 'live' && live.arenaState.status !== 'finished' ? (
          <ArenaBattleStage
            room={live.room}
            arenaState={live.arenaState}
            uid={adventurerProfile.uid}
            onExit={() => void leaveCurrentRoom()}
          />
        ) : (
          <ArenaResultsView
            arenaState={live.arenaState}
            profile={adventurerProfile}
            onProfileUpdated={setAdventurerProfile}
            onOpenSanctum={() => setSanctumOpen(true)}
            onExit={() => void leaveCurrentRoom()}
          />
        )
      ) : live.room.phase === 'lobby' ? (
        <LiveLobby
          room={live.room}
          players={live.players}
          uid={uid!}
          onLeave={() => void leaveCurrentRoom()}
        />
      ) : live.room.phase === 'live' ? (
        <LiveExam
          room={live.room}
          players={live.players}
          answers={live.answers}
          uid={uid!}
          onExit={() => void leaveCurrentRoom()}
        />
      ) : (
        <LiveResults
          room={live.room}
          players={live.players}
          answers={live.answers}
          reactions={live.reactions}
          uid={uid!}
          onExit={() => void leaveCurrentRoom()}
        />
      )}

      {adventurerProfile && (
        <GuildSanctumModal
          isOpen={sanctumOpen}
          profile={adventurerProfile}
          onProfileUpdated={setAdventurerProfile}
          onClose={() => setSanctumOpen(false)}
        />
      )}
    </>
  );
}
