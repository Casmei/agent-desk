import { describe, expect, it } from 'vitest';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ContactPort } from './contact.port.js';
import type { ConversationPort } from './conversation.port.js';
import { GetConversationContact } from './get-conversation-contact.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const maria = Contact.create({
  businessId,
  channelConnectionId: '00000000-0000-7000-8000-0000000000b1',
  address: '100000000000001@lid',
  channelDetails: {
    channel: 'whatsapp',
    profileName: 'Maria',
    phone: '5511988887777',
  },
});

function getWith(found: Conversation | null) {
  const conversations: ConversationPort = {
    findById: async () => found,
    findByContact: async () => null,
    destinationOf: async () => null,
    addIfAbsent: async (conversation) => conversation,
    lastAgentOf: async () => null,
    changeOwner: async () => {},
    touch: async () => {},
    list: async () => [],
    findSummary: async () => null,
    markRead: async () => {},
    ownershipsOf: async () => [],
    insights: async () => {
      throw new Error('not used');
    },
  };
  const contacts: ContactPort = {
    findById: async () => maria,
    findByAddress: async () => null,
    addIfAbsent: async (contact) => contact,
  };
  return new GetConversationContact(conversations, contacts);
}

describe('GetConversationContact', () => {
  it('returns the contact of the conversation with the profile name and the phone', async () => {
    const conversation = Conversation.start({
      businessId,
      channelConnectionId: maria.channelConnectionId,
      contactId: maria.id,
      owner: { type: 'human' },
      lastMessageAt: new Date(),
    });

    expect(
      await getWith(conversation).execute({
        businessId,
        conversationId: conversation.id,
      }),
    ).toEqual({
      id: maria.id,
      address: '100000000000001@lid',
      name: 'Maria',
      phone: '5511988887777',
    });
  });

  it('fails when the conversation does not exist', async () => {
    await expect(
      getWith(null).execute({ businessId, conversationId: maria.id }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
