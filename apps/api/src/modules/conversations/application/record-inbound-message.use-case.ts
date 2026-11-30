import { Injectable, Logger } from '@nestjs/common';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import { Contact } from '../domain/contact.entity.js';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import { Message, type MessageContent } from '../domain/message.entity.js';
import { ContactPort } from './contact.port.js';
import { ConversationPort } from './conversation.port.js';
import { MessagePort } from './message.port.js';

export interface RecordInboundMessageInput {
  businessId: string;
  connectionId: string;
  contactAddress: string;
  contactDetails: Record<string, unknown>;
  externalId: string;
  content: MessageContent;
  sentAt: Date;
  /** `human` for a message sent from the business number that is not an echo. */
  author: 'contact' | 'human';
  ownerOfNewConversation: ConversationOwner;
}

export interface RecordedInboundMessage {
  conversationId: string;
  ownerType: ConversationOwner['type'];
  /** False when the same message had already been recorded (a repeated webhook). */
  isNew: boolean;
}

@Injectable()
export class RecordInboundMessage {
  private readonly logger = new Logger(RecordInboundMessage.name);

  constructor(
    private readonly contacts: ContactPort,
    private readonly conversations: ConversationPort,
    private readonly messages: MessagePort,
    private readonly events: EventPublisher,
  ) {}

  async execute(
    input: RecordInboundMessageInput,
  ): Promise<RecordedInboundMessage> {
    const contact = await this.contactOf(input);
    const conversation = await this.conversationOf(
      contact,
      input.ownerOfNewConversation,
      input.sentAt,
    );
    // The takeover comes before the message: a retried webhook finds the message
    // already recorded, takes it for an echo, and would never hand the conversation over.
    const ownerType =
      input.author === 'human'
        ? await this.takeOver(conversation)
        : conversation.owner.type;
    const received = {
      businessId: input.businessId,
      channelConnectionId: input.connectionId,
      conversationId: conversation.id,
      externalId: input.externalId,
      content: input.content,
      sentAt: input.sentAt,
    };
    const isNew = await this.messages.addIfAbsent(
      input.author === 'human'
        ? Message.receiveOwn(received)
        : Message.receive(received),
    );
    if (isNew)
      await this.conversations.touch(
        input.businessId,
        conversation.id,
        input.sentAt,
      );
    return { conversationId: conversation.id, ownerType, isNew };
  }

  /** HumanTakeover (REQ-CV-03): the human wrote, so the human owns the conversation. */
  private async takeOver(conversation: Conversation): Promise<'human'> {
    if (conversation.owner.type === 'agent') {
      await this.conversations.changeOwner(
        conversation.businessId,
        conversation.id,
        { type: 'human' },
        'human_takeover',
      );
      await this.events.publish({
        businessId: conversation.businessId,
        type: 'ConversationHandedOff',
        data: {
          conversationId: conversation.id,
          channelConnectionId: conversation.channelConnectionId,
          contactId: conversation.contactId,
          reason: 'human_takeover',
          summary: null,
        },
      });
      this.logger.log('conversation handed off', {
        businessId: conversation.businessId,
        connectionId: conversation.channelConnectionId,
        conversationId: conversation.id,
        reason: 'human_takeover',
      });
    }
    return 'human';
  }

  private async contactOf(input: RecordInboundMessageInput): Promise<Contact> {
    const known = await this.contacts.findByAddress(
      input.businessId,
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
      businessId: input.businessId,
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

  private async conversationOf(
    contact: Contact,
    owner: ConversationOwner,
    firstMessageAt: Date,
  ): Promise<Conversation> {
    const known = await this.conversations.findByContact(
      contact.businessId,
      contact.id,
    );
    if (known) {
      this.logDebugOf('conversation found', known);
      return known;
    }

    const started = Conversation.start({
      businessId: contact.businessId,
      channelConnectionId: contact.channelConnectionId,
      contactId: contact.id,
      owner,
      lastMessageAt: firstMessageAt,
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
