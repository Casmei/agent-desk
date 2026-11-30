import { describe, expect, it } from 'vitest';
import type { Contact } from '../domain/contact.entity.js';
import type { Conversation } from '../domain/conversation.entity.js';
import type { ContactPort } from './contact.port.js';
import type { ConversationPort } from './conversation.port.js';
import type {
  SendConversationMessage,
  SendConversationMessageInput,
} from './send-conversation-message.use-case.js';
import { SendMessageToAddress } from './send-message-to-address.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const channelConnectionId = '00000000-0000-7000-8000-000000000001';

describe('SendMessageToAddress', () => {
  it('starts a conversation owned by the human for a new address and sends the text in it', async () => {
    const contacts: Contact[] = [];
    const conversations: Conversation[] = [];
    const sent: SendConversationMessageInput[] = [];
    const contactPort = {
      findByAddress: async () => null,
      addIfAbsent: async (contact: Contact) => {
        contacts.push(contact);
        return contact;
      },
    } as unknown as ContactPort;
    const conversationPort = {
      findByContact: async () => null,
      addIfAbsent: async (conversation: Conversation) => {
        conversations.push(conversation);
        return conversation;
      },
    } as unknown as ConversationPort;
    const sendConversationMessage = {
      execute: async (input: SendConversationMessageInput) => {
        sent.push(input);
      },
    } as unknown as SendConversationMessage;

    await new SendMessageToAddress(
      contactPort,
      conversationPort,
      sendConversationMessage,
    ).execute({
      businessId,
      channelConnectionId,
      address: '5521977776666',
      text: 'Uma conversa precisa de você.',
    });

    expect(contacts[0]).toMatchObject({ address: '5521977776666' });
    expect(conversations[0]?.owner).toEqual({ type: 'human' });
    expect(sent).toEqual([
      {
        businessId,
        conversationId: conversations[0]?.id,
        author: 'agent',
        text: 'Uma conversa precisa de você.',
      },
    ]);
  });
});
