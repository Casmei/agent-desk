import { describe, expect, it } from 'vitest';
import type {
  EventPublisher,
  NewDomainEvent,
} from '../../../shared/events/event-publisher.port.js';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { HandOffConversation } from './hand-off-conversation.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

function handOffWith(owner: ConversationOwner | null) {
  const conversation =
    owner &&
    Conversation.start({
      businessId,
      channelConnectionId: 'connection-id',
      contactId: 'contact-id',
      owner,
      lastMessageAt: new Date(),
    });
  const ownerChanges: unknown[][] = [];
  const published: NewDomainEvent[] = [];
  const conversations = {
    findById: async () => conversation,
    changeOwner: async (...args: unknown[]) => {
      ownerChanges.push(args);
    },
  } as unknown as ConversationPort;
  const events: EventPublisher = {
    publish: async (event) => {
      published.push(event);
    },
  };
  return {
    handOff: new HandOffConversation(conversations, events),
    conversationId: conversation?.id ?? 'unknown-id',
    ownerChanges,
    published,
  };
}

describe('HandOffConversation', () => {
  it('hands the conversation of an agent over to the human and publishes ConversationHandedOff', async () => {
    const { handOff, conversationId, ownerChanges, published } = handOffWith({
      type: 'agent',
      agentId: 'agent-id',
    });

    const handedOff = await handOff.execute({
      businessId,
      conversationId,
      reason: 'customer_asked_for_human',
      summary: 'Quer falar sobre um pedido atrasado.',
    });

    expect(handedOff).toBe(true);
    expect(ownerChanges).toEqual([
      [
        businessId,
        conversationId,
        { type: 'human' },
        'customer_asked_for_human',
        'Quer falar sobre um pedido atrasado.',
      ],
    ]);
    expect(published).toEqual([
      {
        businessId,
        type: 'ConversationHandedOff',
        data: {
          conversationId,
          channelConnectionId: 'connection-id',
          contactId: 'contact-id',
          reason: 'customer_asked_for_human',
          summary: 'Quer falar sobre um pedido atrasado.',
        },
      },
    ]);
  });

  it('publishes ConversationTakenOver instead of ConversationHandedOff when the human takes over', async () => {
    const { handOff, conversationId, published } = handOffWith({
      type: 'agent',
      agentId: 'agent-id',
    });

    await handOff.execute({
      businessId,
      conversationId,
      reason: 'human_takeover',
      summary: null,
    });

    expect(published).toEqual([
      {
        businessId,
        type: 'ConversationTakenOver',
        data: {
          conversationId,
          channelConnectionId: 'connection-id',
          contactId: 'contact-id',
        },
      },
    ]);
  });

  it('changes nothing when a human already owns the conversation', async () => {
    const { handOff, conversationId, ownerChanges, published } = handOffWith({
      type: 'human',
    });

    const handedOff = await handOff.execute({
      businessId,
      conversationId,
      reason: 'max_iterations_reached',
      summary: null,
    });

    expect(handedOff).toBe(false);
    expect(ownerChanges).toEqual([]);
    expect(published).toEqual([]);
  });

  it('fails for an unknown conversation', async () => {
    const { handOff } = handOffWith(null);

    await expect(
      handOff.execute({
        businessId,
        conversationId: 'unknown-id',
        reason: 'human_takeover',
        summary: null,
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
