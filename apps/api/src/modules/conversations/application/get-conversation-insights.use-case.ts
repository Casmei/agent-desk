import { Injectable } from '@nestjs/common';
import {
  type ConversationInsights,
  type ConversationInsightsQuery,
  ConversationPort,
} from './conversation.port.js';

@Injectable()
export class GetConversationInsights {
  constructor(private readonly conversations: ConversationPort) {}

  execute(query: ConversationInsightsQuery): Promise<ConversationInsights> {
    return this.conversations.insights(query);
  }
}
