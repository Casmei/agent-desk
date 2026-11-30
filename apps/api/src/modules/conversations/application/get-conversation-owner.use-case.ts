import { Injectable } from '@nestjs/common';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

@Injectable()
export class GetConversationOwner {
  constructor(private readonly conversations: ConversationPort) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<ConversationOwner> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    return conversation.owner;
  }
}
