import { describe, expect, it } from 'vitest';
import { Contact } from '../domain/contact.entity.js';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import type { Message } from '../domain/message.entity.js';
import type { ContactPort } from './contact.port.js';
import type {
  HandOffConversation,
  HandOffConversationInput,
} from './hand-off-conversation.use-case.js';
import type { ConversationPort } from './conversation.port.js';
import type { MessagePort } from './message.port.js';
import { RecordInboundMessage } from './record-inbound-message.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const input = {
  businessId,
  connectionId: '00000000-0000-7000-8000-000000000001',
  contactAddress: '100000000000001@lid',
  contactDetails: { channel: 'whatsapp', profileName: 'Contato Teste' },
  externalId: 'TESTMSG00000001',
  content: { type: 'text' as const, text: 'Oi' },
  inReplyToExternalId: undefined,
  sentAt: new Date(1795800000 * 1000),
  author: 'contact' as const,
  ownerOfNewConversation: { type: 'human' as const },
};

const humanInput = {
  ...input,
  externalId: 'PHONEMSG0000001',
  content: { type: 'text' as const, text: 'Deixa que eu respondo' },
  author: 'human' as const,
};

const agentId = '00000000-0000-7000-8000-0000000000a1';

function recordWith({
  contact,
  conversation,
  alreadyRecorded = false,
  messageIdsByExternalId = {},
}: {
  contact: Contact | null;
  conversation: Conversation | null;
  alreadyRecorded?: boolean;
  messageIdsByExternalId?: Record<string, string>;
}) {
  const added: {
    contacts: Contact[];
    conversations: Conversation[];
    messages: Message[];
    ownerChanges: { conversationId: string; owner: ConversationOwner }[];
  } = { contacts: [], conversations: [], messages: [], ownerChanges: [] };
  const touched: { conversationId: string; sentAt: Date }[] = [];
  const contacts: ContactPort = {
    findById: async () => null,
    findByAddress: async () => contact,
    addIfAbsent: async (newContact) => {
      added.contacts.push(newContact);
      return newContact;
    },
  };
  const conversations: ConversationPort = {
    findById: async () => null,
    destinationOf: async () => null,
    lastAgentOf: async () => null,
    findByContact: async () => conversation,
    addIfAbsent: async (newConversation) => {
      added.conversations.push(newConversation);
      return newConversation;
    },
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
    findIdByExternalId: async (_businessId, _conversationId, externalId) =>
      messageIdsByExternalId[externalId] ?? null,
    hasPendingOutbound: async () => false,
    contactMessagesOf: async () => [],
    historyOf: async () => [],
    countAgentMessagesSince: async () => 0,
    findDelivery: async () => null,
    recordDelivery: async () => {},
    messagesOf: async () => [],
    addIfAbsent: async (message) => {
      added.messages.push(message);
      return !alreadyRecorded;
    },
  };
  const handOffConversation = {
    execute: async ({ conversationId }: HandOffConversationInput) => {
      added.ownerChanges.push({ conversationId, owner: { type: 'human' } });
      return true;
    },
  } as unknown as HandOffConversation;
  return {
    record: new RecordInboundMessage(
      contacts,
      conversations,
      messages,
      handOffConversation,
    ),
    added,
    touched,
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
      businessId,
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    const conversation = Conversation.start({
      businessId,
      channelConnectionId: input.connectionId,
      contactId: contact.id,
      owner: { type: 'human' },
      lastMessageAt: new Date(),
    });
    const { record, added } = recordWith({ contact, conversation });

    await record.execute(input);

    expect(added.contacts).toHaveLength(0);
    expect(added.conversations).toHaveLength(0);
  });

  it('records the message in the conversation of the contact', async () => {
    const contact = Contact.create({
      businessId,
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    const conversation = Conversation.start({
      businessId,
      channelConnectionId: input.connectionId,
      contactId: contact.id,
      owner: { type: 'human' },
      lastMessageAt: new Date(),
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

  it('links the message to the earlier message of the conversation it replies to', async () => {
    const { record, added } = recordWith({
      contact: null,
      conversation: null,
      messageIdsByExternalId: { '3EB0AGENTPHOTO01': 'agent-photo-id' },
    });

    await record.execute({ ...input, inReplyToExternalId: '3EB0AGENTPHOTO01' });

    expect(added.messages[0]?.inReplyToMessageId).toBe('agent-photo-id');
  });

  it('records a reply without the link when the replied message is not in the conversation', async () => {
    const { record, added } = recordWith({ contact: null, conversation: null });

    await record.execute({ ...input, inReplyToExternalId: 'UNKNOWN0000001' });

    expect(added.messages[0]?.inReplyToMessageId).toBeNull();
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

  describe('a message the human sent from the business number', () => {
    function conversationOwnedBy(owner: ConversationOwner) {
      const contact = Contact.create({
        businessId,
        channelConnectionId: input.connectionId,
        address: input.contactAddress,
        channelDetails: input.contactDetails,
      });
      const conversation = Conversation.start({
        businessId,
        channelConnectionId: input.connectionId,
        contactId: contact.id,
        owner,
        lastMessageAt: new Date(),
      });
      return { contact, conversation };
    }

    it('takes the conversation over from the agent', async () => {
      const { contact, conversation } = conversationOwnedBy({
        type: 'agent',
        agentId,
      });
      const { record, added } = recordWith({ contact, conversation });

      const recorded = await record.execute(humanInput);

      expect(added.ownerChanges).toEqual([
        { conversationId: conversation.id, owner: { type: 'human' } },
      ]);
      expect(recorded.ownerType).toBe('human');
    });

    it('records the message as sent by the human', async () => {
      const { contact, conversation } = conversationOwnedBy({
        type: 'agent',
        agentId,
      });
      const { record, added } = recordWith({ contact, conversation });

      await record.execute(humanInput);

      expect(added.messages[0]).toMatchObject({
        conversationId: conversation.id,
        externalId: 'PHONEMSG0000001',
        direction: 'outbound',
        author: 'human',
        status: 'sent',
        content: 'Deixa que eu respondo',
        sentAt: humanInput.sentAt,
      });
    });

    it('keeps the owner when the human already owns the conversation', async () => {
      const { contact, conversation } = conversationOwnedBy({ type: 'human' });
      const { record, added } = recordWith({ contact, conversation });

      await record.execute(humanInput);

      expect(added.ownerChanges).toEqual([]);
      expect(added.messages).toHaveLength(1);
    });
  });

  it('moves the conversation to the time of the received message', async () => {
    const { record, added, touched } = recordWith({
      contact: null,
      conversation: null,
    });

    await record.execute(input);

    expect(touched).toEqual([
      { conversationId: added.conversations[0]?.id, sentAt: input.sentAt },
    ]);
  });

  it('does not move the conversation for a duplicated message', async () => {
    const { record, touched } = recordWith({
      contact: null,
      conversation: null,
      alreadyRecorded: true,
    });

    await record.execute(input);

    expect(touched).toEqual([]);
  });
});
