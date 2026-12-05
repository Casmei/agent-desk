import { describe, expect, it } from 'vitest';
import type {
  ConversationListItem,
  ConversationPort,
} from './conversation.port.js';
import { ListConversations } from './list-conversations.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

function anItem(id: string, lastMessageAt: string): ConversationListItem {
  return {
    id,
    channelConnectionId: '00000000-0000-7000-8000-000000000001',
    lastMessageAt: new Date(lastMessageAt),
    contact: {
      id: `contact-${id}`,
      address: `${id}@lid`,
      details: { channel: 'whatsapp' },
    },
    lastMessage: {
      author: 'contact',
      content: 'Oi',
      isAudio: false,
      status: 'received',
      sentAt: new Date(lastMessageAt),
    },
    owner: { type: 'human' },
    unread: false,
  };
}

function listWith(stored: ConversationListItem[]) {
  const conversations: ConversationPort = {
    findById: async () => null,
    findByContact: async () => null,
    destinationOf: async () => null,
    addIfAbsent: async (conversation) => conversation,
    lastAgentOf: async () => null,
    changeOwner: async () => {},
    touch: async () => {},
    list: async (query) => stored.slice(0, query.limit),
    findSummary: async () => null,
    markRead: async () => {},
    ownershipsOf: async () => [],
    insights: async () => {
      throw new Error('not used');
    },
  };
  return { list: new ListConversations(conversations) };
}

const firstPage = {
  businessId,
  userId: '00000000-0000-7000-8000-0000000000c1',
  search: null,
  owner: null,
  before: null,
  limit: 2,
};

describe('ListConversations', () => {
  it('returns a cursor to the next page when there are more conversations', async () => {
    const { list } = listWith([
      anItem('c', '2026-11-29T14:32:00Z'),
      anItem('b', '2026-11-29T14:20:00Z'),
      anItem('a', '2026-11-29T13:58:00Z'),
    ]);

    const page = await list.execute(firstPage);

    expect(page.items.map((item) => item.id)).toEqual(['c', 'b']);
    expect(page.nextCursor).toEqual({
      lastMessageAt: new Date('2026-11-29T14:20:00Z'),
      id: 'b',
    });
  });

  it('returns no cursor on the last page', async () => {
    const { list } = listWith([
      anItem('b', '2026-11-29T14:20:00Z'),
      anItem('a', '2026-11-29T13:58:00Z'),
    ]);

    const page = await list.execute(firstPage);

    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
  });
});
