import type { UserAdminMessage } from '../services/firebase';

export type ThreadSenderRole = 'user' | 'admin';

export interface MessageThreadEntry {
  id: string;
  senderRole: ThreadSenderRole;
  senderName: string;
  text: string;
  createdAt: string;
}

export const MAX_MESSAGE_THREAD_ENTRIES = 100;
export const MAX_MESSAGE_TEXT_LENGTH = 5000;

export function makeThreadEntryId(nowMs = Date.now()): string {
  return `rep_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Normalizes a UserAdminMessage (either legacy single-reply or multi-turn `thread`)
 * into a chronological array starting with the original message.
 */
export function normalizeMessageThread(
  msg: Pick<
    UserAdminMessage,
    'id' | 'senderName' | 'message' | 'createdAt' | 'adminReply' | 'repliedAt' | 'repliedBy' | 'thread'
  >
): MessageThreadEntry[] {
  const root: MessageThreadEntry = {
    id: `${msg.id}_root`,
    senderRole: 'user',
    senderName: (msg.senderName || 'Examinee').trim() || 'Examinee',
    text: msg.message || '',
    createdAt: msg.createdAt,
  };

  const hasThreadArray = Array.isArray(msg.thread) && msg.thread.length > 0;
  const followUps: MessageThreadEntry[] = [];

  if (hasThreadArray) {
    for (let i = 0; i < msg.thread!.length; i += 1) {
      const item = msg.thread![i];
      if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
      followUps.push({
        id: item.id || `${msg.id}_t_${i}`,
        senderRole: item.senderRole === 'admin' ? 'admin' : 'user',
        senderName:
          (item.senderName || '').trim() ||
          (item.senderRole === 'admin' ? 'Administrator' : root.senderName),
        text: item.text,
        createdAt: item.createdAt || msg.repliedAt || msg.createdAt,
      });
    }
  } else if (typeof msg.adminReply === 'string' && msg.adminReply.trim()) {
    followUps.push({
      id: `${msg.id}_legacy_reply`,
      senderRole: 'admin',
      senderName: (msg.repliedBy || '').trim() || 'Administrator',
      text: msg.adminReply.trim(),
      createdAt: msg.repliedAt || msg.createdAt,
    });
  }

  followUps.sort((a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || ''));
  return [root, ...followUps];
}

export function getLatestActivityTimestamp(
  msg: Pick<UserAdminMessage, 'createdAt' | 'repliedAt' | 'updatedAt' | 'thread'>
): string {
  const candidates = [msg.createdAt, msg.repliedAt, msg.updatedAt];
  if (Array.isArray(msg.thread)) {
    for (const item of msg.thread) {
      if (item?.createdAt) candidates.push(item.createdAt);
    }
  }
  let best = msg.createdAt;
  let bestMs = Date.parse(best) || 0;
  for (const c of candidates) {
    if (!c) continue;
    const ms = Date.parse(c);
    if (!Number.isNaN(ms) && ms >= bestMs) {
      bestMs = ms;
      best = c;
    }
  }
  return best;
}

export function sortMessagesByLatestActivity<
  T extends Pick<UserAdminMessage, 'createdAt' | 'repliedAt' | 'updatedAt' | 'thread'>
>(list: readonly T[]): T[] {
  return [...list].sort(
    (a, b) =>
      (Date.parse(getLatestActivityTimestamp(b)) || 0) -
      (Date.parse(getLatestActivityTimestamp(a)) || 0)
  );
}

export function hasAnyAdminReply(
  msg: Pick<UserAdminMessage, 'adminReply' | 'thread'>
): boolean {
  if (typeof msg.adminReply === 'string' && msg.adminReply.trim().length > 0) {
    return true;
  }
  return Array.isArray(msg.thread) && msg.thread.some((item) => item.senderRole === 'admin');
}

export function buildFollowUpPatch(
  msg: Pick<
    UserAdminMessage,
    'id' | 'senderName' | 'message' | 'createdAt' | 'adminReply' | 'repliedAt' | 'repliedBy' | 'thread'
  >,
  input: {
    senderRole: ThreadSenderRole;
    senderName: string;
    text: string;
    now?: string;
    entryId?: string;
  }
): {
  thread: MessageThreadEntry[];
  updatedAt: string;
  status: UserAdminMessage['status'];
  adminReply?: string;
  repliedAt?: string;
  repliedBy?: string;
} {
  const trimmed = input.text.trim().slice(0, MAX_MESSAGE_TEXT_LENGTH);
  if (!trimmed) {
    throw new Error('Reply text cannot be empty.');
  }
  const now = input.now || new Date().toISOString();
  const existingReplies = normalizeMessageThread(msg).slice(1);
  const cleanName =
    input.senderName.trim().slice(0, 128) ||
    (input.senderRole === 'admin' ? 'Administrator' : msg.senderName || 'Examinee');

  const nextEntry: MessageThreadEntry = {
    id: input.entryId || makeThreadEntryId(Date.parse(now) || Date.now()),
    senderRole: input.senderRole,
    senderName: cleanName,
    text: trimmed,
    createdAt: now,
  };

  const nextThread = [...existingReplies, nextEntry].slice(-MAX_MESSAGE_THREAD_ENTRIES);

  if (input.senderRole === 'admin') {
    return {
      thread: nextThread,
      updatedAt: now,
      status: 'replied',
      adminReply: trimmed,
      repliedAt: now,
      repliedBy: cleanName,
    };
  }

  return {
    thread: nextThread,
    updatedAt: now,
    status: 'unread',
  };
}
