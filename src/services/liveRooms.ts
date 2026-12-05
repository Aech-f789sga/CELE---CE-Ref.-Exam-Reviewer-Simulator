import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  isRoomStale,
  LivePlayer,
  LiveReaction,
  LiveRoom,
  makeRoomCode,
  RoomConfig,
  RoomMode,
  RoomVisibility,
} from '../data/liveRoom';

export class RoomError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RoomError';
  }
}

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'guest';
}

export async function createRoom(params: {
  config: RoomConfig;
  mode: RoomMode;
  visibility: RoomVisibility;
  host: { uid: string; name: string; photoURL?: string };
}): Promise<string> {
  const hostId = sanitizeUid(params.host.uid);
  const hostName = (params.host.name || 'Host').trim().slice(0, 120) || 'Host';
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = makeRoomCode();
    const roomRef = doc(db, 'liveRooms', code);
    const snap = await getDoc(roomRef).catch(() => null);
    if (snap && snap.exists()) continue;

    const room: LiveRoom = {
      code,
      hostId,
      hostName,
      visibility: params.visibility,
      mode: params.mode,
      phase: 'lobby',
      config: params.config,
      questionIds: [],
      createdAt: new Date().toISOString(),
    };

    await setDoc(roomRef, room);
    return code;
  }
  throw new RoomError('Could not allocate a unique room code. Try again.');
}

export async function joinRoom(
  code: string,
  player: { uid: string; name: string; photoURL?: string }
): Promise<LiveRoom> {
  const roomCode = code.trim().toUpperCase();
  const safeUid = sanitizeUid(player.uid);
  const safeName = (player.name || 'Player').trim().slice(0, 120) || 'Player';
  const roomRef = doc(db, 'liveRooms', roomCode);
  const snap = await getDoc(roomRef);
  if (!snap.exists()) {
    throw new RoomError(`No room found with code ${roomCode}.`);
  }

  const room = snap.data() as LiveRoom;
  if (room.phase === 'finished') {
    throw new RoomError('That session has already finished.');
  }

  const playerRef = doc(db, 'liveRooms', roomCode, 'players', safeUid);
  if (room.phase !== 'lobby' && (room.mode === 'arena' || room.mode === 'versus')) {
    const existingPlayerSnap = await getDoc(playerRef);
    if (!existingPlayerSnap.exists()) {
      throw new RoomError('That match has already started.');
    }
  }

  const now = new Date().toISOString();
  const playerDoc: LivePlayer = {
    uid: safeUid,
    name: safeName,
    ...(player.photoURL ? { photoURL: player.photoURL } : {}),
    isHost: room.hostId === safeUid,
    joinedAt: now,
    lastSeenAt: now,
  };

  await setDoc(playerRef, playerDoc, { merge: true });
  return room;
}

export async function listPublicRooms(): Promise<LiveRoom[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'liveRooms'), where('visibility', '==', 'public'))
    );
    return snap.docs
      .map((d) => d.data() as LiveRoom)
      .filter((r) => r.phase === 'lobby' && !isRoomStale(r))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function leaveRoom(
  code: string,
  uid: string,
  isHost: boolean,
  phase: LiveRoom['phase']
): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  await deleteDoc(doc(db, 'liveRooms', roomCode, 'players', uid)).catch(() => undefined);
  if (isHost && phase === 'lobby') {
    await updateDoc(doc(db, 'liveRooms', roomCode), {
      phase: 'finished',
      finishedAt: new Date().toISOString(),
    }).catch(() => undefined);
  }
}

export async function startRoom(
  code: string,
  questionIds: string[],
  durationSeconds: number
): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  const now = Date.now();
  await updateDoc(doc(db, 'liveRooms', roomCode), {
    phase: 'live',
    questionIds,
    startedAt: new Date(now).toISOString(),
    ...(durationSeconds > 0 ? { endsAt: now + durationSeconds * 1000 } : {}),
  });
}

export async function castVote(
  code: string,
  questionId: string,
  uid: string,
  label: string
): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  const answerRef = doc(db, 'liveRooms', roomCode, 'answers', questionId);
  await setDoc(answerRef, { [uid]: label }, { merge: true });
}

export async function touchPlayerHeartbeat(code: string, uid: string): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  try {
    await updateDoc(doc(db, 'liveRooms', roomCode, 'players', uid), {
      lastSeenAt: new Date().toISOString(),
    });
  } catch {
    /* ignore if player doc not yet created or already removed */
  }
}

export async function markFinished(
  code: string,
  uid: string,
  stats: { correct: number; answeredCount: number },
  fallbackName = 'Player',
  isHost = false
): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  const now = new Date().toISOString();
  const ref = doc(db, 'liveRooms', roomCode, 'players', uid);
  try {
    await updateDoc(ref, {
      finishedAt: now,
      lastSeenAt: now,
      correct: stats.correct,
      answeredCount: stats.answeredCount,
    });
  } catch {
    await setDoc(
      ref,
      {
        uid,
        name: fallbackName,
        isHost,
        joinedAt: now,
        lastSeenAt: now,
        finishedAt: now,
        correct: stats.correct,
        answeredCount: stats.answeredCount,
      },
      { merge: true }
    );
  }
}

export async function finishRoom(code: string): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  await updateDoc(doc(db, 'liveRooms', roomCode), {
    phase: 'finished',
    finishedAt: new Date().toISOString(),
  });
}

export async function sendReaction(
  code: string,
  reaction: Omit<LiveReaction, 'id'>
): Promise<void> {
  const roomCode = code.trim().toUpperCase();
  const id = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'liveRooms', roomCode, 'reactions', id), reaction);
}
