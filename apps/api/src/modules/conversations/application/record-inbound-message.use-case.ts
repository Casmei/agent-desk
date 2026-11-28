import { Injectable, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(RecordInboundMessage.name);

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
    if (known) {
      this.logger.debug('contact found', {
        connectionId: input.connectionId,
        contactId: known.id,
      });
      return known;
    }

    const created = Contact.create({
      channelConnectionId: input.connectionId,
      address: input.contactAddress,
      channelDetails: input.contactDetails,
    });
    const stored = await this.contacts.addIfAbsent(created);
    // Another webhook may have stored the same contact first.
    this.logger.debug(
      stored.id === created.id ? 'contact created' : 'contact found',
      { connectionId: input.connectionId, contactId: stored.id },
    );
    return stored;
  }

  private async conversationOf(contact: Contact): Promise<Conversation> {
    const known = await this.conversations.findByContact(contact.id);
    if (known) {
      this.logDebugOf('conversation found', known);
      return known;
    }

    const started = Conversation.start({
      channelConnectionId: contact.channelConnectionId,
      contactId: contact.id,
    });
    const stored = await this.conversations.addIfAbsent(started);
    this.logDebugOf(
      stored.id === started.id ? 'conversation created' : 'conversation found',
      stored,
    );
    return stored;
  }

  private logDebugOf(message: string, conversation: Conversation): void {
    this.logger.debug(message, {
      connectionId: conversation.channelConnectionId,
      contactId: conversation.contactId,
      conversationId: conversation.id,
    });
  }
}
