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

/** Handoff from the agent to the human, for every trigger (REQ-TL-07): ConversationTakenOver for the HumanTakeover, ConversationHandedOff for the others. */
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
    const handedOver = {
      conversationId,
      channelConnectionId: conversation.channelConnectionId,
      contactId: conversation.contactId,
    };
    // The human who took over is already in the conversation: the handoff notice is not for them.
    await this.events.publish(
      reason === 'human_takeover'
        ? { businessId, type: 'ConversationTakenOver', data: handedOver }
        : {
            businessId,
            type: 'ConversationHandedOff',
            data: { ...handedOver, reason, summary },
          },
    );
    this.logger.log('conversation handed off', {
      businessId,
      connectionId: conversation.channelConnectionId,
      conversationId,
      reason,
    });
    return true;
  }
}
