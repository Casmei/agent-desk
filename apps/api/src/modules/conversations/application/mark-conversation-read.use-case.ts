import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

/** ConversationRead: the user opened the conversation, so what arrived until now is read. */
@Injectable()
export class MarkConversationRead {
  constructor(private readonly conversations: ConversationPort) {}

  async execute({
    businessId,
    conversationId,
    userId,
  }: {
    businessId: string;
    conversationId: string;
    userId: string;
  }): Promise<void> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);

    await this.conversations.markRead(
      businessId,
      conversationId,
      userId,
      new Date(),
    );
  }
}
