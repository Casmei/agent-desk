import { describe, expect, it } from 'vitest';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { ListConversationOwnerships } from './list-conversation-ownerships.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('ListConversationOwnerships', () => {
  it('fails when the conversation does not exist', async () => {
    const conversations = {
      findById: async () => null,
      ownershipsOf: async () => [],
    } as unknown as ConversationPort;

    await expect(
      new ListConversationOwnerships(conversations).execute({
        businessId,
        conversationId: 'unknown',
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
