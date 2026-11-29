import { describe, expect, it } from 'vitest';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { ListConversationOwnerships } from './list-conversation-ownerships.use-case.js';

describe('ListConversationOwnerships', () => {
  it('fails when the conversation does not exist', async () => {
    const conversations = {
      findById: async () => null,
      ownershipsOf: async () => [],
    } as unknown as ConversationPort;

    await expect(
      new ListConversationOwnerships(conversations).execute({
        conversationId: 'unknown',
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
