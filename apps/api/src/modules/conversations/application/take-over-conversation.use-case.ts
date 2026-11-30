import { Injectable } from '@nestjs/common';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import { HandOffConversation } from './hand-off-conversation.use-case.js';

export interface TakenOverConversation {
  conversationId: string;
  owner: ConversationOwner;
  /** False when the human already owned the conversation and nothing changed. */
  takenOver: boolean;
}

/** HumanTakeover from the panel (REQ-CV-03): the human takes the conversation before writing. */
@Injectable()
export class TakeOverConversation {
  constructor(private readonly handOffConversation: HandOffConversation) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<TakenOverConversation> {
    const takenOver = await this.handOffConversation.execute({
      businessId,
      conversationId,
      reason: 'human_takeover',
      summary: null,
    });
    return { conversationId, owner: { type: 'human' }, takenOver };
  }
}
