import { describe, expect, it } from 'vitest';
import { Conversation } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { Message } from '../domain/message.entity.js';
import type { ConversationPort } from './conversation.port.js';
import type {
  MessageDeliveryJob,
  MessageDeliveryPort,
} from './message-delivery.port.js';
import type { MessagePort } from './message.port.js';
import { SendConversationMessage } from './send-conversation-message.use-case.js';

const conversation = Conversation.start({
  channelConnectionId: '00000000-0000-7000-8000-000000000001',
  contactId: '00000000-0000-7000-8000-000000000002',
  owner: { type: 'human' },
});

function sendWith(found: Conversation | null) {
  const added: Message[] = [];
  const scheduled: MessageDeliveryJob[] = [];
  const conversations: ConversationPort = {
    findById: async () => found,
    findByContact: async () => null,
    addIfAbsent: async (newConversation) => newConversation,
  };
  const messages: MessagePort = {
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    findDelivery: async () => null,
    recordDelivery: async () => {},
    addIfAbsent: async (message) => {
      added.push(message);
      return true;
    },
  };
  const delivery: MessageDeliveryPort = {
    schedule: async (job) => {
      scheduled.push(job);
    },
  };
  return {
    send: new SendConversationMessage(conversations, messages, delivery),
    added,
    scheduled,
  };
}

describe('SendConversationMessage', () => {
  it('records a pending message and schedules its delivery', async () => {
    const { send, added, scheduled } = sendWith(conversation);

    const output = await send.execute({
      conversationId: conversation.id,
      text: 'Temos sim!',
    });

    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      conversationId: conversation.id,
      channelConnectionId: conversation.channelConnectionId,
      author: 'human',
      status: 'pending',
      content: 'Temos sim!',
    });
    expect(scheduled).toEqual([{ messageId: added[0]?.id }]);
    expect(output).toMatchObject({ id: added[0]?.id, status: 'pending' });
  });

  it('fails when the conversation does not exist', async () => {
    const { send, added, scheduled } = sendWith(null);

    await expect(
      send.execute({ conversationId: conversation.id, text: 'Oi' }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
    expect(added).toHaveLength(0);
    expect(scheduled).toHaveLength(0);
  });
});
