import { Injectable } from '@nestjs/common';
import { Contact } from '../domain/contact.entity.js';
import { Conversation } from '../domain/conversation.entity.js';
import { ContactPort } from './contact.port.js';
import { ConversationPort } from './conversation.port.js';

export interface RecordInboundMessageInput {
  connectionId: string;
  contactAddress: string;
  contactDetails: Record<string, unknown>;
}

@Injectable()
export class RecordInboundMessage {
  constructor(
    private readonly contacts: ContactPort,
    private readonly conversations: ConversationPort,
  ) {}

  async execute(input: RecordInboundMessageInput): Promise<void> {
    const contact = await this.contactOf(input);
    await this.conversationOf(contact);
  }

  private async contactOf(input: RecordInboundMessageInput): Promise<Contact> {
    const known = await this.contacts.findByAddress(
      input.connectionId,
      input.contactAddress,
    );
    if (known) return known;

    return this.contacts.addIfAbsent(
      Contact.create({
        channelConnectionId: input.connectionId,
        address: input.contactAddress,
        channelDetails: input.contactDetails,
      }),
    );
  }

  private async conversationOf(contact: Contact): Promise<Conversation> {
    const known = await this.conversations.findByContact(contact.id);
    if (known) return known;

    return this.conversations.addIfAbsent(
      Conversation.start({
        channelConnectionId: contact.channelConnectionId,
        contactId: contact.id,
      }),
    );
  }
}
