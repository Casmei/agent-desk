import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import {
  type ConversationOwnershipEntry,
  ConversationPort,
} from './conversation.port.js';

/** Who owned the conversation and when, so the inbox can show each handoff and release in the thread. */
@Injectable()
export class ListConversationOwnerships {
  constructor(private readonly conversations: ConversationPort) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<ConversationOwnershipEntry[]> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    return this.conversations.ownershipsOf(businessId, conversationId);
  }
}
