import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import type {
  AnswerVotes,
  LivePlayer,
  LiveReaction,
  LiveRoom,
} from '../data/liveRoom';
import type { ArenaBattleState } from '../data/arenaTypes';
import { subscribeArenaState } from '../services/arenaRooms';

export function useLiveRoom(code: string | null | undefined, _uid?: string) {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [answers, setAnswers] = useState<AnswerVotes>({});
  const [reactions, setReactions] = useState<LiveReaction[]>([]);
  const [arenaState, setArenaState] = useState<ArenaBattleState | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(code));
  const [gone, setGone] = useState<boolean>(false);

  useEffect(() => {
    if (!code) {
      setRoom(null);
      setPlayers([]);
      setAnswers({});
      setReactions([]);
      setArenaState(null);
      setLoading(false);
      setGone(false);
      return;
    }

    const roomCode = code.trim().toUpperCase();
    setLoading(true);
    setGone(false);

    const roomRef = doc(db, 'liveRooms', roomCode);
    const playersRef = collection(db, 'liveRooms', roomCode, 'players');
    const answersRef = collection(db, 'liveRooms', roomCode, 'answers');
    const reactionsRef = query(
      collection(db, 'liveRooms', roomCode, 'reactions'),
      orderBy('at', 'desc')
    );

    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setRoom(null);
          setGone(true);
        } else {
          setRoom(snap.data() as LiveRoom);
          setGone(false);
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    const unsubPlayers = onSnapshot(
      playersRef,
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data() as LivePlayer));
      },
      () => undefined
    );

    const unsubAnswers = onSnapshot(
      answersRef,
      (snap) => {
        const next: AnswerVotes = {};
        snap.docs.forEach((d) => {
          next[d.id] = d.data() as Record<string, string>;
        });
        setAnswers(next);
      },
      () => undefined
    );

    const unsubReactions = onSnapshot(
      reactionsRef,
      (snap) => {
        setReactions(
          snap.docs.slice(0, 30).map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LiveReaction, 'id'>),
          }))
        );
      },
      () => undefined
    );

    const unsubArena = subscribeArenaState(roomCode, setArenaState);

    return () => {
      unsubRoom();
      unsubPlayers();
      unsubAnswers();
      unsubReactions();
      unsubArena();
    };
  }, [code]);

  return { room, players, answers, reactions, arenaState, loading, gone };
}
