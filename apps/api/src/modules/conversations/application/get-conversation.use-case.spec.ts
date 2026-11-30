import { describe, expect, it } from 'vitest';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { GetConversation } from './get-conversation.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('GetConversation', () => {
  it('fails when the conversation does not exist', async () => {
    const conversations = {
      findSummary: async () => null,
    } as unknown as ConversationPort;

    await expect(
      new GetConversation(conversations).execute({
        businessId,
        conversationId: 'unknown',
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
