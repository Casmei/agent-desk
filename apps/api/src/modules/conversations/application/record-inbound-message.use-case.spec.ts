import { describe, expect, it } from 'vitest';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import type { ContactPort } from './contact.port.js';
import type { ConversationPort } from './conversation.port.js';
import { RecordInboundMessage } from './record-inbound-message.use-case.js';

const input = {
  connectionId: '00000000-0000-7000-8000-000000000001',
  contactAddress: '100000000000001@lid',
  contactDetails: { channel: 'whatsapp', profileName: 'Contato Teste' },
};

function recordWith({
  contact,
  conversation,
}: {
  contact: Contact | null;
  conversation: Conversation | null;
}) {
  const added: { contacts: Contact[]; conversations: Conversation[] } = {
    contacts: [],
    conversations: [],
  };
  const contacts: ContactPort = {
    findByAddress: async () => contact,
    addIfAbsent: async (newContact) => {
      added.contacts.push(newContact);
      return newContact;
    },
  };
  const conversations: ConversationPort = {
    findByContact: async () => conversation,
    addIfAbsent: async (newConversation) => {
      added.conversations.push(newConversation);
      return newConversation;
    },
  };
  return { record: new RecordInboundMessage(contacts, conversations), added };
}

describe('RecordInboundMessage', () => {
  it('creates a contact and a conversation owned by an agent for a new address', async () => {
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
      owner: { type: 'agent' },
    });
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
    });
    const { record, added } = recordWith({ contact, conversation });

    await record.execute(input);

    expect(added.contacts).toHaveLength(0);
    expect(added.conversations).toHaveLength(0);
  });
});
