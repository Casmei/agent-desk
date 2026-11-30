import { describe, expect, it } from 'vitest';
import type { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { TakeOverConversation } from './take-over-conversation.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const agentId = '00000000-0000-7000-8000-0000000000a1';

function takeOverWith(owner: ConversationOwner | null) {
  const conversation =
    owner &&
    Conversation.start({
      businessId,
      channelConnectionId: 'connection-id',
      contactId: 'contact-id',
      owner,
      lastMessageAt: new Date(),
    });
  const ownerChanges: { conversationId: string; owner: ConversationOwner }[] =
    [];
  const conversations = {
    findById: async () => conversation,
    changeOwner: async (
      _businessId: string,
      conversationId: string,
      newOwner: ConversationOwner,
    ) => {
      ownerChanges.push({ conversationId, owner: newOwner });
    },
  } as unknown as ConversationPort;
  const events: EventPublisher = { publish: async () => {} };
  return {
    takeOver: new TakeOverConversation(conversations, events),
    conversationId: conversation?.id ?? 'unknown-id',
    ownerChanges,
  };
}

describe('TakeOverConversation', () => {
  it('hands the conversation of an agent over to the human', async () => {
    const { takeOver, conversationId, ownerChanges } = takeOverWith({
      type: 'agent',
      agentId,
    });

    const takenOver = await takeOver.execute({ businessId, conversationId });

    expect(ownerChanges).toEqual([
      { conversationId, owner: { type: 'human' } },
    ]);
    expect(takenOver).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: true,
    });
  });

  it('changes nothing when the human already owns the conversation', async () => {
    const { takeOver, conversationId, ownerChanges } = takeOverWith({
      type: 'human',
    });

    const takenOver = await takeOver.execute({ businessId, conversationId });

    expect(ownerChanges).toEqual([]);
    expect(takenOver).toEqual({
      conversationId,
      owner: { type: 'human' },
      takenOver: false,
    });
  });

  it('refuses an unknown conversation', async () => {
    const { takeOver } = takeOverWith(null);

    await expect(
      takeOver.execute({ businessId, conversationId: 'unknown-id' }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
