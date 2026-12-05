import { describe, expect, it } from 'vitest';
import { Conversation } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { Message } from '../domain/message.entity.js';
import type { AttachmentStoragePort } from './attachment-storage.port.js';
import type { ConversationPort } from './conversation.port.js';
import type {
  MessageDeliveryJob,
  MessageDeliveryPort,
} from './message-delivery.port.js';
import type { MessagePort } from './message.port.js';
import { SendConversationMessage } from './send-conversation-message.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const conversation = Conversation.start({
  businessId,
  channelConnectionId: '00000000-0000-7000-8000-000000000001',
  contactId: '00000000-0000-7000-8000-000000000002',
  owner: { type: 'human' },
  lastMessageAt: new Date(),
});

function sendWith(
  found: Conversation | null,
  { copyFails = false }: { copyFails?: boolean } = {},
) {
  const added: Message[] = [];
  const copies: { sourceUrl: string; key: string }[] = [];
  const scheduled: MessageDeliveryJob[] = [];
  const touched: { conversationId: string; sentAt: Date }[] = [];
  const conversations: ConversationPort = {
    findById: async () => found,
    destinationOf: async () => null,
    lastAgentOf: async () => null,
    findByContact: async () => null,
    addIfAbsent: async (newConversation) => newConversation,
    changeOwner: async () => {},
    touch: async (_businessId, conversationId, sentAt) => {
      touched.push({ conversationId, sentAt });
    },
    list: async () => [],
    findSummary: async () => null,
    markRead: async () => {},
    ownershipsOf: async () => [],
    insights: async () => {
      throw new Error('not used');
    },
  };
  const messages: MessagePort = {
    hasExternalId: async () => false,
    findIdByExternalId: async () => null,
    hasPendingOutbound: async () => false,
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    countAgentMessagesSince: async () => 0,
    findDelivery: async () => null,
    recordDelivery: async () => {},
    messagesOf: async () => [],
    addIfAbsent: async (message) => {
      added.push(message);
      return true;
    },
  };
  const delivery: MessageDeliveryPort = {
    schedule: async (job) => {
      scheduled.push(job);
    },
    showTyping: async () => {},
  };
  const storage: AttachmentStoragePort = {
    copyFrom: async (sourceUrl, key) => {
      if (copyFails) throw new Error('source url expired');
      copies.push({ sourceUrl, key });
    },
    urlOf: async () => '',
  };
  return {
    send: new SendConversationMessage(
      conversations,
      messages,
      delivery,
      storage,
    ),
    added,
    copies,
    scheduled,
    touched,
  };
}

describe('SendConversationMessage', () => {
  it('records a pending message and schedules its delivery', async () => {
    const { send, added, scheduled } = sendWith(conversation);

    const output = await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'human',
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
    expect(scheduled).toEqual([{ businessId, messageId: added[0]?.id }]);
    expect(output).toMatchObject({ id: added[0]?.id, status: 'pending' });
  });

  it('records the image of the message, with the text as its caption', async () => {
    const { send, added } = sendWith(conversation);

    await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: { url: 'https://fotos.loja.com/realme-c71.jpeg' },
    });

    expect(added[0]).toMatchObject({
      content: '📱 Realme C71 128gb',
      attachment: {
        fileType: 'image',
        externalUrl: 'https://fotos.loja.com/realme-c71.jpeg',
      },
    });
  });

  it('stores a copy of the image, because its original URL may expire', async () => {
    const { send, added, copies } = sendWith(conversation);

    await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: { url: 'https://fotos.loja.com/realme-c71.jpeg' },
    });

    expect(copies).toEqual([
      {
        sourceUrl: 'https://fotos.loja.com/realme-c71.jpeg',
        key: expect.stringMatching(new RegExp(`^${businessId}/`)),
      },
    ]);
    expect(added[0]?.attachment?.storageKey).toBe(copies[0]?.key);
  });

  it('still sends the image when its copy cannot be stored', async () => {
    const { send, added, scheduled } = sendWith(conversation, {
      copyFails: true,
    });

    await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'agent',
      text: '📱 Realme C71 128gb',
      image: { url: 'https://fotos.loja.com/realme-c71.jpeg' },
    });

    expect(added[0]?.attachment).toMatchObject({
      externalUrl: 'https://fotos.loja.com/realme-c71.jpeg',
      storageKey: null,
    });
    expect(scheduled).toHaveLength(1);
  });

  it('fails when the conversation does not exist', async () => {
    const { send, added, scheduled } = sendWith(null);

    await expect(
      send.execute({
        businessId,
        conversationId: conversation.id,
        author: 'human',
        text: 'Oi',
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
    expect(added).toHaveLength(0);
    expect(scheduled).toHaveLength(0);
  });

  it('records the message with the agent as the author when the agent sends it', async () => {
    const { send, added } = sendWith(conversation);

    await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'agent',
      text: 'Temos sim!',
    });

    expect(added[0]).toMatchObject({ author: 'agent', direction: 'outbound' });
  });

  it('moves the conversation to the time of the sent message', async () => {
    const { send, added, touched } = sendWith(conversation);

    await send.execute({
      businessId,
      conversationId: conversation.id,
      author: 'human',
      text: 'Temos sim!',
    });

    expect(touched).toEqual([
      { conversationId: conversation.id, sentAt: added[0]?.sentAt },
    ]);
  });
});
