import { Injectable, Logger } from '@nestjs/common';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

export interface TakenOverConversation {
  conversationId: string;
  owner: ConversationOwner;
  /** False when the human already owned the conversation and nothing changed. */
  takenOver: boolean;
}

/** HumanTakeover from the panel (REQ-CV-03): the human takes the conversation before writing. */
@Injectable()
export class TakeOverConversation {
  private readonly logger = new Logger(TakeOverConversation.name);

  constructor(
    private readonly conversations: ConversationPort,
    private readonly events: EventPublisher,
  ) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<TakenOverConversation> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    if (conversation.owner.type === 'human') {
      return { conversationId, owner: conversation.owner, takenOver: false };
    }

    const owner: ConversationOwner = { type: 'human' };
    await this.conversations.changeOwner(
      businessId,
      conversationId,
      owner,
      'human_takeover',
    );
    await this.events.publish({
      businessId,
      type: 'ConversationHandedOff',
      data: {
        conversationId,
        channelConnectionId: conversation.channelConnectionId,
        contactId: conversation.contactId,
        reason: 'human_takeover',
        summary: null,
      },
    });
    this.logger.log('conversation handed off', {
      connectionId: conversation.channelConnectionId,
      conversationId,
      reason: 'human_takeover',
    });
    return { conversationId, owner, takenOver: true };
  }
}
