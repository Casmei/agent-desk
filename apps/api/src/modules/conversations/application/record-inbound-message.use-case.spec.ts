import { describe, expect, it } from 'vitest';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import type { Message } from '../domain/message.entity.js';
import type { ContactPort } from './contact.port.js';
import type { ConversationPort } from './conversation.port.js';
import type { MessagePort } from './message.port.js';
import { RecordInboundMessage } from './record-inbound-message.use-case.js';

const input = {
  connectionId: '00000000-0000-7000-8000-000000000001',
  contactAddress: '100000000000001@lid',
  contactDetails: { channel: 'whatsapp', profileName: 'Contato Teste' },
  externalId: 'TESTMSG00000001',
  content: { type: 'text' as const, text: 'Oi' },
  sentAt: new Date(1795800000 * 1000),
  ownerOfNewConversation: { type: 'human' as const },
};

const agentId = '00000000-0000-7000-8000-0000000000a1';

function recordWith({
  contact,
  conversation,
  alreadyRecorded = false,
}: {
  contact: Contact | null;
  conversation: Conversation | null;
  alreadyRecorded?: boolean;
}) {
  const added: {
    contacts: Contact[];
    conversations: Conversation[];
    messages: Message[];
  } = { contacts: [], conversations: [], messages: [] };
  const contacts: ContactPort = {
    findByAddress: async () => contact,
    addIfAbsent: async (newContact) => {
      added.contacts.push(newContact);
      return newContact;
    },
  };
  const conversations: ConversationPort = {
    findById: async () => null,
    destinationOf: async () => null,
    findByContact: async () => conversation,
    addIfAbsent: async (newConversation) => {
      added.conversations.push(newConversation);
      return newConversation;
    },
  };
  const messages: MessagePort = {
    hasExternalId: async () => false,
    hasPendingOutbound: async () => false,
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    countAgentMessagesSince: async () => 0,
    findDelivery: async () => null,
    recordDelivery: async () => {},
    addIfAbsent: async (message) => {
      added.messages.push(message);
      return !alreadyRecorded;
    },
  };
  return {
    record: new RecordInboundMessage(contacts, conversations, messages),
    added,
  };
}

describe('RecordInboundMessage', () => {
  it('creates a contact and a conversation owned by a human for a new address', async () => {
    const { record, added } = recordWith({ contact: null, conversation: null });

    await record.execute(input);

    expect(added.contacts).toHaveLength(1);
    expect(added.contacts[0]).toMatchObject({
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    expect(added.conversations).toHaveLength(1);
    expect(added.conversations[0]).toMatchObject({
      channelConnectionId: input.connectionId,
      contactId: added.contacts[0]?.id,
      owner: { type: 'human' },
    });
  });

  it('opens a new conversation with the agent that takes new conversations', async () => {
    const { record, added } = recordWith({ contact: null, conversation: null });

    await record.execute({
      ...input,
      ownerOfNewConversation: { type: 'agent', agentId },
    });

    expect(added.conversations[0]?.owner).toEqual({ type: 'agent', agentId });
  });

  it('reuses the contact and the conversation of a known address', async () => {
    const contact = Contact.create({
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    const conversation = Conversation.start({
      channelConnectionId: input.connectionId,
      contactId: contact.id,
      owner: { type: 'human' },
    });
    const { record, added } = recordWith({ contact, conversation });

    await record.execute(input);

    expect(added.contacts).toHaveLength(0);
    expect(added.conversations).toHaveLength(0);
  });

  it('records the message in the conversation of the contact', async () => {
    const contact = Contact.create({
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    const conversation = Conversation.start({
      channelConnectionId: input.connectionId,
      contactId: contact.id,
      owner: { type: 'human' },
    });
    const { record, added } = recordWith({ contact, conversation });

    await record.execute(input);

    expect(added.messages).toHaveLength(1);
    expect(added.messages[0]).toMatchObject({
      channelConnectionId: input.connectionId,
      conversationId: conversation.id,
      externalId: input.externalId,
      content: 'Oi',
    });
  });

  it('tells the caller which conversation got the message and who owns it', async () => {
    const { record, added } = recordWith({ contact: null, conversation: null });

    const recorded = await record.execute({
      ...input,
      ownerOfNewConversation: { type: 'agent', agentId },
    });

    expect(recorded).toEqual({
      conversationId: added.conversations[0]?.id,
      ownerType: 'agent',
      isNew: true,
    });
  });

  it('tells the caller when the message had already been recorded', async () => {
    const { record } = recordWith({
      contact: null,
      conversation: null,
      alreadyRecorded: true,
    });

    const recorded = await record.execute(input);

    expect(recorded.isNew).toBe(false);
  });
});
