import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFollowUpPatch,
  getLatestActivityTimestamp,
  hasAnyAdminReply,
  MAX_MESSAGE_THREAD_ENTRIES,
  normalizeMessageThread,
  sortMessagesByLatestActivity,
} from './messageThreads';

describe('messageThreads', () => {
  it('normalizes a legacy single-reply message without losing the original adminReply', () => {
    const timeline = normalizeMessageThread({
      id: 'msg_1',
      senderName: 'Marisol',
      message: 'My marks disappeared after updating.',
      createdAt: '2026-12-02T10:00:00.000Z',
      adminReply: 'We checked your account and added cloud sync.',
      repliedAt: '2026-12-08T01:00:00.000Z',
      repliedBy: 'Ash',
    });

    assert.equal(timeline.length, 2);
    assert.equal(timeline[0].senderRole, 'user');
    assert.equal(timeline[0].text, 'My marks disappeared after updating.');
    assert.equal(timeline[1].senderRole, 'admin');
    assert.equal(timeline[1].senderName, 'Ash');
    assert.equal(timeline[1].text, 'We checked your account and added cloud sync.');
  });

  it('preserves legacy adminReply when user continues replying in the same thread', () => {
    const baseMsg = {
      id: 'msg_1',
      senderName: 'Marisol',
      message: 'Original question',
      createdAt: '2026-12-02T10:00:00.000Z',
      adminReply: 'First admin reply',
      repliedAt: '2026-12-08T01:00:00.000Z',
      repliedBy: 'Ash',
    };

    const userPatch = buildFollowUpPatch(baseMsg, {
      senderRole: 'user',
      senderName: 'Marisol',
      text: 'Thank you, I signed in again now!',
      now: '2026-12-08T01:30:00.000Z',
      entryId: 'rep_u1',
    });

    assert.equal(userPatch.status, 'unread');
    assert.equal(userPatch.thread.length, 2);
    assert.equal(userPatch.thread[0].text, 'First admin reply');
    assert.equal(userPatch.thread[0].senderRole, 'admin');
    assert.equal(userPatch.thread[1].text, 'Thank you, I signed in again now!');
    assert.equal(userPatch.thread[1].senderRole, 'user');
    assert.equal(userPatch.adminReply, undefined);
  });

  it('appends admin follow-up reply and sets status to replied while keeping prior turns', () => {
    const existing = {
      id: 'msg_2',
      senderName: 'Bryincraft',
      message: 'Can you open Algebra?',
      createdAt: '2026-12-07T08:00:00.000Z',
      thread: [
        {
          id: 'r1',
          senderRole: 'admin' as const,
          senderName: 'Ash',
          text: 'Opened now.',
          createdAt: '2026-12-07T09:00:00.000Z',
        },
        {
          id: 'r2',
          senderRole: 'user' as const,
          senderName: 'Bryincraft',
          text: 'How about Trigonometry?',
          createdAt: '2026-12-07T10:00:00.000Z',
        },
      ],
    };

    const adminPatch = buildFollowUpPatch(existing, {
      senderRole: 'admin',
      senderName: 'Ash',
      text: 'Trigonometry is open too!',
      now: '2026-12-07T11:00:00.000Z',
      entryId: 'r3',
    });

    assert.equal(adminPatch.status, 'replied');
    assert.equal(adminPatch.adminReply, 'Trigonometry is open too!');
    assert.equal(adminPatch.thread.length, 3);
    assert.deepEqual(
      adminPatch.thread.map((e) => e.id),
      ['r1', 'r2', 'r3']
    );
  });

  it('sorts threads by latest reply timestamp descending and tracks admin reply presence', () => {
    const olderWithNewReply = {
      id: 'm1',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-08T05:00:00.000Z',
      thread: [
        {
          id: 'r1',
          senderRole: 'user' as const,
          senderName: 'Ana',
          text: 'Follow up',
          createdAt: '2026-12-08T05:00:00.000Z',
        },
      ],
    };
    const newerWithNoReplies = {
      id: 'm2',
      createdAt: '2026-12-05T00:00:00.000Z',
    };

    const sorted = sortMessagesByLatestActivity([newerWithNoReplies, olderWithNewReply]);
    assert.equal(sorted[0].id, 'm1');
    assert.equal(getLatestActivityTimestamp(olderWithNewReply), '2026-12-08T05:00:00.000Z');
    assert.equal(hasAnyAdminReply(olderWithNewReply), false);
    assert.equal(
      hasAnyAdminReply({
        thread: [{ id: 'a1', senderRole: 'admin', senderName: 'Ash', text: 'Hi', createdAt: '2026-12-08T06:00:00.000Z' }],
      }),
      true
    );
  });

  it('caps thread entries to MAX_MESSAGE_THREAD_ENTRIES', () => {
    const fullThread = Array.from({ length: MAX_MESSAGE_THREAD_ENTRIES }, (_, idx) => ({
      id: `r_${idx}`,
      senderRole: idx % 2 === 0 ? ('admin' as const) : ('user' as const),
      senderName: idx % 2 === 0 ? 'Ash' : 'User',
      text: `Message ${idx}`,
      createdAt: new Date(1700000000000 + idx * 1000).toISOString(),
    }));

    const patch = buildFollowUpPatch(
      {
        id: 'm_cap',
        senderName: 'User',
        message: 'Root',
        createdAt: '2023-11-01T00:00:00.000Z',
        thread: fullThread,
      },
      {
        senderRole: 'user',
        senderName: 'User',
        text: 'Latest message',
        now: '2026-12-08T01:00:00.000Z',
        entryId: 'r_newest',
      }
    );

    assert.equal(patch.thread.length, MAX_MESSAGE_THREAD_ENTRIES);
    assert.equal(patch.thread[patch.thread.length - 1].id, 'r_newest');
  });
});
