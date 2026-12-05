/**
 * Firestore reads for the administrator's multiplayer panel.
 *
 * Two listings, each its own read so one refusal cannot blank the other:
 *
 *   - `liveRooms` — every room, private ones included. The public list rule
 *     only admits documents whose `visibility` is `public`, which is most of
 *     what a query would return and almost none of what is actually played
 *     (rooms default to private), so the admin needs its own `list` clause.
 *   - `rpgProfiles` — every adventurer profile, to count awakenings.
 *
 * Neither collection is readable by a non-admin as a listing. When the
 * published ruleset has not caught up, the read is refused and the flag on the
 * snapshot says so, so the panel can name the cause instead of reporting a
 * confident zero.
 */
import { collection, getDocs, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  roomTitle,
  type MultiplayerProfileRow,
  type MultiplayerRoomRow,
} from '../data/multiplayerStats';
import { computeProfileCombatPower } from '../data/arenaRankings';
import type { AdventurerProfile } from '../data/arenaTypes';
import type { LiveRoom } from '../data/liveRoom';

export interface MultiplayerSnapshot {
  rooms: MultiplayerRoomRow[];
  profiles: MultiplayerProfileRow[];
  /** False when Firestore refused to list rooms (rules not published yet). */
  roomsReadable: boolean;
  /** False when Firestore refused to list profiles (rules not published yet). */
  profilesReadable: boolean;
}

function logListingError(error: unknown, path: string): void {
  const payload = {
    error: error instanceof Error ? error.message : String(error),
    operationType: 'list',
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
    },
  };
  console.warn('Firestore Error:', JSON.stringify(payload));
}

function toRoomRow(data: LiveRoom): MultiplayerRoomRow {
  const count = Array.isArray(data.questionIds) && data.questionIds.length > 0
    ? data.questionIds.length
    : data.config?.itemCount ?? 0;
  return {
    code: data.code ?? '',
    hostId: data.hostId ?? '',
    hostName: data.hostName ?? '',
    mode: data.mode ?? 'versus',
    phase: data.phase ?? 'lobby',
    kind: data.config?.kind ?? 'drill',
    visibility: data.visibility ?? 'private',
    questionCount: count,
    title: data.config ? roomTitle({ config: data.config, mode: data.mode ?? 'versus' }) : undefined,
    createdAt: data.createdAt ?? '',
    startedAt: data.startedAt,
    finishedAt: data.finishedAt,
  };
}

function toProfileRow(id: string, raw: Partial<AdventurerProfile>): MultiplayerProfileRow {
  const cp =
    raw.speciesId && raw.roleId
      ? computeProfileCombatPower({
          battleCombatPower: raw.battleCombatPower ?? 0,
          wins: raw.wins ?? 0,
          winStreak: raw.winStreak ?? 0,
          unlockedSkills: raw.unlockedSkills ?? {},
          trainingPoints: raw.trainingPoints ?? 0,
          combatPowerPenalty: raw.combatPowerPenalty ?? 0,
          hasReceivedBlessing: Boolean(raw.hasReceivedBlessing),
        })
      : undefined;

  return {
    uid: raw.uid ?? id,
    displayName: raw.displayName ?? 'Adventurer',
    speciesId: raw.speciesId,
    roleId: raw.roleId,
    rankTier: raw.rankTier ?? 'F',
    combatPower: cp,
    wins: raw.wins ?? 0,
    losses: raw.losses ?? 0,
    updatedAt: raw.updatedAt ?? '',
    hasSelectedBuild: Boolean(raw.hasSelectedBuild),
    hasReceivedBlessing: Boolean(raw.hasReceivedBlessing),
  };
}

export async function fetchMultiplayerSnapshot(): Promise<MultiplayerSnapshot> {
  const [roomsResult, profilesResult] = await Promise.allSettled([
    getDocs(collection(db, 'liveRooms')),
    getDocs(collection(db, 'rpgProfiles')),
  ]);

  const rooms =
    roomsResult.status === 'fulfilled'
      ? roomsResult.value.docs.map((d) => toRoomRow(d.data() as LiveRoom))
      : [];
  const profiles =
    profilesResult.status === 'fulfilled'
      ? profilesResult.value.docs.map((d) =>
          toProfileRow(d.id, d.data() as Partial<AdventurerProfile>)
        )
      : [];

  if (roomsResult.status === 'rejected') {
    logListingError(roomsResult.reason, 'liveRooms');
  }
  if (profilesResult.status === 'rejected') {
    logListingError(profilesResult.reason, 'rpgProfiles');
  }

  return {
    rooms,
    profiles,
    roomsReadable: roomsResult.status === 'fulfilled',
    profilesReadable: profilesResult.status === 'fulfilled',
  };
}

export function subscribeMultiplayerSnapshot(
  onUpdate: (snapshot: MultiplayerSnapshot) => void
): () => void {
  const current: MultiplayerSnapshot = {
    rooms: [],
    profiles: [],
    roomsReadable: true,
    profilesReadable: true,
  };

  const emit = () =>
    onUpdate({
      rooms: [...current.rooms],
      profiles: [...current.profiles],
      roomsReadable: current.roomsReadable,
      profilesReadable: current.profilesReadable,
    });

  const unsubRooms = onSnapshot(
    collection(db, 'liveRooms'),
    (snap) => {
      current.rooms = snap.docs.map((d) => toRoomRow(d.data() as LiveRoom));
      current.roomsReadable = true;
      emit();
    },
    (err) => {
      logListingError(err, 'liveRooms');
      current.roomsReadable = false;
      emit();
    }
  );

  const unsubProfiles = onSnapshot(
    collection(db, 'rpgProfiles'),
    (snap) => {
      current.profiles = snap.docs.map((d) =>
        toProfileRow(d.id, d.data() as Partial<AdventurerProfile>)
      );
      current.profilesReadable = true;
      emit();
    },
    (err) => {
      logListingError(err, 'rpgProfiles');
      current.profilesReadable = false;
      emit();
    }
  );

  return () => {
    unsubRooms();
    unsubProfiles();
  };
}
