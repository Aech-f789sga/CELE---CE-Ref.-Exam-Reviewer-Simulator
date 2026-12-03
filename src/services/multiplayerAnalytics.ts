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
import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import type {
  MultiplayerProfileRow,
  MultiplayerRoomRow,
} from '../data/multiplayerStats';
import type { LiveRoom } from '../data/liveRoom';

export interface MultiplayerSnapshot {
  rooms: MultiplayerRoomRow[];
  profiles: MultiplayerProfileRow[];
  /** False when Firestore refused to list rooms (rules not published yet). */
  roomsReadable: boolean;
  /** False when Firestore refused to list profiles (rules not published yet). */
  profilesReadable: boolean;
}

function toRoomRow(data: LiveRoom): MultiplayerRoomRow {
  return {
    code: data.code ?? '',
    hostId: data.hostId ?? '',
    mode: data.mode ?? 'versus',
    phase: data.phase ?? 'lobby',
    kind: data.config?.kind ?? 'drill',
    visibility: data.visibility ?? 'private',
    createdAt: data.createdAt ?? '',
    startedAt: data.startedAt,
    finishedAt: data.finishedAt,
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
      ? profilesResult.value.docs.map((d) => {
          const raw = d.data() as Partial<MultiplayerProfileRow>;
          return {
            uid: raw.uid ?? d.id,
            hasSelectedBuild: Boolean(raw.hasSelectedBuild),
            hasReceivedBlessing: Boolean(raw.hasReceivedBlessing),
          };
        })
      : [];

  if (roomsResult.status === 'rejected') {
    console.warn('Multiplayer rooms unavailable to this account:', roomsResult.reason);
  }
  if (profilesResult.status === 'rejected') {
    console.warn('Adventurer profiles unavailable to this account:', profilesResult.reason);
  }

  return {
    rooms,
    profiles,
    roomsReadable: roomsResult.status === 'fulfilled',
    profilesReadable: profilesResult.status === 'fulfilled',
  };
}
