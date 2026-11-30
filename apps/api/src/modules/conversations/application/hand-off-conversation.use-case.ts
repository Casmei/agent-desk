import { Injectable, Logger } from '@nestjs/common';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import type { HandoffReason } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

export type { HandoffReason };

export interface HandOffConversationInput {
  businessId: string;
  conversationId: string;
  reason: HandoffReason;
  summary: string | null;
}

/** Handoff from the agent to the human, for every trigger (REQ-TL-07); it always emits ConversationHandedOff. */
@Injectable()
export class HandOffConversation {
  private readonly logger = new Logger(HandOffConversation.name);

  constructor(
    private readonly conversations: ConversationPort,
    private readonly events: EventPublisher,
  ) {}

  /** False when a human already owned the conversation and nothing changed. */
  async execute({
    businessId,
    conversationId,
    reason,
    summary,
  }: HandOffConversationInput): Promise<boolean> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    if (conversation.owner.type === 'human') return false;

    await this.conversations.changeOwner(
      businessId,
      conversationId,
      { type: 'human' },
      reason,
      summary,
    );
    await this.events.publish({
      businessId,
      type: 'ConversationHandedOff',
      data: {
        conversationId,
        channelConnectionId: conversation.channelConnectionId,
        contactId: conversation.contactId,
        reason,
        summary,
      },
    });
    this.logger.log('conversation handed off', {
      businessId,
      connectionId: conversation.channelConnectionId,
      conversationId,
      reason,
    });
    return true;
  }
}
