import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import {
  ConversationPort,
  type ConversationSummary,
} from './conversation.port.js';

@Injectable()
export class GetConversation {
  constructor(private readonly conversations: ConversationPort) {}

  async execute({
    conversationId,
  }: {
    conversationId: string;
  }): Promise<ConversationSummary> {
    const summary = await this.conversations.findSummary(conversationId);
    if (!summary) throw new ConversationNotFoundError(conversationId);
    return summary;
  }
}
