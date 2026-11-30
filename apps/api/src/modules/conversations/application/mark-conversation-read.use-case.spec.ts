import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Conversation } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { MarkConversationRead } from './mark-conversation-read.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const userId = '00000000-0000-7000-8000-0000000000c1';

const now = new Date('2026-11-30T16:10:00Z');

function markReadWith(exists: boolean) {
  const conversation =
    exists &&
    Conversation.start({
      businessId,
      channelConnectionId: 'connection-id',
      contactId: 'contact-id',
      owner: { type: 'human' },
      lastMessageAt: new Date('2026-11-30T16:07:00Z'),
    });
  const reads: unknown[][] = [];
  const conversations = {
    findById: async () => conversation || null,
    markRead: async (...args: unknown[]) => {
      reads.push(args);
    },
  } as unknown as ConversationPort;
  return {
    markRead: new MarkConversationRead(conversations),
    conversationId: conversation ? conversation.id : 'unknown-id',
    reads,
  };
}

describe('MarkConversationRead', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('records the time the user read the conversation', async () => {
    const { markRead, conversationId, reads } = markReadWith(true);

    await markRead.execute({ businessId, conversationId, userId });

    expect(reads).toEqual([[businessId, conversationId, userId, now]]);
  });

  it('refuses an unknown conversation', async () => {
    const { markRead, reads } = markReadWith(false);

    await expect(
      markRead.execute({ businessId, conversationId: 'unknown-id', userId }),
    ).rejects.toThrow(ConversationNotFoundError);
    expect(reads).toEqual([]);
  });
});
