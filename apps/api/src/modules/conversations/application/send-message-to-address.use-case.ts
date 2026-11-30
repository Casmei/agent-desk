import { Injectable } from '@nestjs/common';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { ContactPort } from './contact.port.js';
import { ConversationPort } from './conversation.port.js';
import { SendConversationMessage } from './send-conversation-message.use-case.js';

export interface SendMessageToAddressInput {
  businessId: string;
  channelConnectionId: string;
  address: string;
  text: string;
}

/**
 * An automatic message to an address that is not the contact of an event, such as the handoff notice.
 * It goes in the conversation of that address, so the echo is recognized and the daily limit counts it.
 */
@Injectable()
export class SendMessageToAddress {
  constructor(
    private readonly contacts: ContactPort,
    private readonly conversations: ConversationPort,
    private readonly sendConversationMessage: SendConversationMessage,
  ) {}

  async execute(input: SendMessageToAddressInput): Promise<void> {
    const conversation = await this.conversationOf(input);
    await this.sendConversationMessage.execute({
      businessId: input.businessId,
      conversationId: conversation.id,
      author: 'agent',
      text: input.text,
    });
  }

  private async conversationOf({
    businessId,
    channelConnectionId,
    address,
  }: SendMessageToAddressInput): Promise<Conversation> {
    const contact =
      (await this.contacts.findByAddress(
        businessId,
        channelConnectionId,
        address,
      )) ??
      (await this.contacts.addIfAbsent(
        Contact.create({
          businessId,
          channelConnectionId,
          address,
          channelDetails: { channel: 'whatsapp' },
        }),
      ));
    // A human owns it, so the agent never answers whoever receives the notices.
    return (
      (await this.conversations.findByContact(businessId, contact.id)) ??
      (await this.conversations.addIfAbsent(
        Conversation.start({
          businessId,
          channelConnectionId,
          contactId: contact.id,
          owner: { type: 'human' },
          lastMessageAt: new Date(),
        }),
      ))
    );
  }
}
