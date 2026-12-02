/**
 * Phase routing for a live room (Co-op, Versus, and Guild Arena 2-Team RPG).
 */
import { useEffect, useState } from 'react';
import { Loader2, LogOut, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLiveRoom } from '../hooks/useLiveRoom';
import { leaveRoom } from '../services/liveRooms';
import { loadAdventurerProfile } from '../services/arenaProfile';
import { joinOrSyncArenaPlayer } from '../services/arenaRooms';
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
}

export function LiveSession({ onExit, locked = false }: Props) {
  return (
    <div className="space-y-3">
      <BetaStrip />
      <LiveSessionBody onExit={onExit} locked={locked} />
    </div>
  );
}

function BetaStrip() {
  return (
    <div className="mx-auto flex max-w-5xl items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2">
      <span className="mt-0.5 shrink-0 rounded border border-amber-500/50 bg-amber-500/20 px-1.5 py-px text-[9px] font-black uppercase tracking-wider text-amber-200">
        Beta
      </span>
      <p className="text-[11px] leading-relaxed text-amber-100/85">
        Multiplayer is in development. Rooms are peer-run — the host&apos;s browser keeps the clock
        and standings. Guild Arena battles award +1 Skill Point per win to upgrade your Skill Tree.
      </p>
    </div>
  );
}

function LiveSessionBody({ onExit, locked = false }: Props) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? profile?.uid;
  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Reviewee';

  const [code, setCode] = useState<string | null>(null);
  const [adventurerProfile, setAdventurerProfile] = useState<AdventurerProfile | null>(null);
  const [sanctumOpen, setSanctumOpen] = useState(false);

  const live = useLiveRoom(code, uid);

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

  const exit = async () => {
    if (code && uid && live.room) {
      await leaveRoom(code, uid, live.room.hostId === uid, live.room.phase).catch(() => {});
    }
    setCode(null);
    onExit();
  };

  return (
    <>
      {!code ? (
        /* Only the hub is gated. Once a code is set the room owns the screen,
           so closing the feature mid-paper does not evict its players. */
        locked ? (
          <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center">
            <Lock className="mx-auto h-8 w-8 text-slate-500" />
            <h2 className="mt-3 font-arnie text-lg font-bold text-white">Multiplayer is locked</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">
              The administrator has paused live rooms. Nobody can create or join one until it is
              opened again. A room already in progress is unaffected.
            </p>
            <button
              type="button"
              onClick={onExit}
              className="mt-5 rounded-xl bg-amber-500 px-4 py-2 text-[11px] font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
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
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-[12.5px] text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Opening room {code}…
        </div>
      ) : live.gone || !live.room ? (
        <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center">
          <LogOut className="mx-auto h-8 w-8 text-slate-600" />
          <h2 className="mt-3 font-arnie text-lg font-bold text-white">This room is closed</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">
            The host closed it, or it timed out after everyone left. Nothing else is affected.
          </p>
          <button
            type="button"
            onClick={() => setCode(null)}
            className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-[12px] font-bold text-amber-950 hover:bg-amber-400 cursor-pointer"
          >
            Back to rooms
          </button>
        </div>
      ) : live.room.mode === 'arena' ? (
        !live.arenaState || !adventurerProfile ? (
          <div className="flex min-h-[40vh] items-center justify-center gap-2 text-[12.5px] text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Syncing Guild Arena room {live.room.code}…
          </div>
        ) : live.room.phase === 'lobby' ? (
          <ArenaLobbyView
            room={live.room}
            arenaState={live.arenaState}
            profile={adventurerProfile}
            onOpenSanctum={() => setSanctumOpen(true)}
            onLeave={() => void exit()}
          />
        ) : live.room.phase === 'appraisal' ? (
          <ArenaAppraisalIntro
            roomCode={live.room.code}
            isHost={live.room.hostId === uid}
            arenaState={live.arenaState}
          />
        ) : live.room.phase === 'live' ? (
          <ArenaBattleStage
            room={live.room}
            arenaState={live.arenaState}
            uid={adventurerProfile.uid}
            onExit={() => void exit()}
          />
        ) : (
          <ArenaResultsView
            arenaState={live.arenaState}
            profile={adventurerProfile}
            onProfileUpdated={setAdventurerProfile}
            onOpenSanctum={() => setSanctumOpen(true)}
            onExit={() => setCode(null)}
          />
        )
      ) : live.room.phase === 'lobby' ? (
        <LiveLobby
          room={live.room}
          players={live.players}
          uid={uid!}
          onLeave={() => void exit()}
        />
      ) : live.room.phase === 'live' ? (
        <LiveExam
          room={live.room}
          players={live.players}
          answers={live.answers}
          uid={uid!}
          onExit={() => void exit()}
        />
      ) : (
        <LiveResults
          room={live.room}
          players={live.players}
          answers={live.answers}
          reactions={live.reactions}
          uid={uid!}
          onExit={() => void exit()}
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
