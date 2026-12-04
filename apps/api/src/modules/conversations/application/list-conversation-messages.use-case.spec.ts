import { describe, expect, it } from 'vitest';
import { Conversation } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { AttachmentStoragePort } from './attachment-storage.port.js';
import type { ConversationPort } from './conversation.port.js';
import { ListConversationMessages } from './list-conversation-messages.use-case.js';
import type { MessagePort, StoredConversationMessage } from './message.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const conversation = Conversation.start({
  businessId,
  channelConnectionId: '00000000-0000-7000-8000-000000000001',
  contactId: '00000000-0000-7000-8000-000000000002',
  owner: { type: 'human' },
  lastMessageAt: new Date('2026-11-29T14:32:00Z'),
});

function aMessage(id: string, sentAt: string): StoredConversationMessage {
  return {
    id,
    direction: 'inbound',
    author: 'contact',
    content: 'Oi',
    isAudio: false,
    attachment: null,
    inReplyTo: null,
    status: 'received',
    sentAt: new Date(sentAt),
  };
}

function listWith(
  found: Conversation | null,
  stored: StoredConversationMessage[],
) {
  const conversations = {
    findById: async () => found,
  } as unknown as ConversationPort;
  const messages = {
    messagesOf: async (query: { limit: number }) =>
      stored.slice(0, query.limit),
  } as unknown as MessagePort;
  const storage: AttachmentStoragePort = {
    copyFrom: async () => {},
    urlOf: async (key) => `https://storage.agent-desk.test/${key}?signed`,
  };
  return new ListConversationMessages(conversations, messages, storage);
}

describe('ListConversationMessages', () => {
  it('returns a cursor to older messages when there are more', async () => {
    const list = listWith(conversation, [
      aMessage('c', '2026-11-29T14:32:00Z'),
      aMessage('b', '2026-11-29T14:29:00Z'),
      aMessage('a', '2026-11-29T14:27:00Z'),
    ]);

    const page = await list.execute({
      businessId,
      conversationId: conversation.id,
      before: null,
      limit: 2,
    });

    expect(page.items.map((message) => message.id)).toEqual(['c', 'b']);
    expect(page.nextCursor).toEqual({
      sentAt: new Date('2026-11-29T14:29:00Z'),
      id: 'b',
    });
  });

  it('fails when the conversation does not exist', async () => {
    const list = listWith(null, []);

    await expect(
      list.execute({
        businessId,
        conversationId: 'unknown',
        before: null,
        limit: 2,
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });

  it('shows an image from its stored copy', async () => {
    const list = listWith(conversation, [
      {
        ...aMessage('a', '2026-11-29T14:27:00Z'),
        attachment: {
          fileType: 'image',
          externalUrl: 'https://fotos.loja.com/expired.jpeg',
          storageKey: 'b001/realme-c71',
        },
      },
    ]);

    const page = await list.execute({
      businessId,
      conversationId: conversation.id,
      before: null,
      limit: 2,
    });

    expect(page.items[0]?.attachment).toEqual({
      fileType: 'image',
      url: 'https://storage.agent-desk.test/b001/realme-c71?signed',
    });
  });

  it('shows an image without a stored copy from its original URL', async () => {
    const list = listWith(conversation, [
      {
        ...aMessage('a', '2026-11-29T14:27:00Z'),
        attachment: {
          fileType: 'image',
          externalUrl: 'https://fotos.loja.com/realme-c71.jpeg',
          storageKey: null,
        },
      },
    ]);

    const page = await list.execute({
      businessId,
      conversationId: conversation.id,
      before: null,
      limit: 2,
    });

    expect(page.items[0]?.attachment).toEqual({
      fileType: 'image',
      url: 'https://fotos.loja.com/realme-c71.jpeg',
    });
  });
});
