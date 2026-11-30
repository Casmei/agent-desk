import { Injectable } from '@nestjs/common';
import {
  type ConversationHistoryMessage,
  MessagePort,
} from './message.port.js';

export type { ConversationHistoryMessage } from './message.port.js';

@Injectable()
export class ListConversationHistory {
  constructor(private readonly messages: MessagePort) {}

  /** The last `limit` messages of the conversation sent up to `until`, oldest first. */
  execute({
    businessId,
    conversationId,
    until,
    limit,
  }: {
    businessId: string;
    conversationId: string;
    until: Date;
    limit: number;
  }): Promise<ConversationHistoryMessage[]> {
    return this.messages.historyOf(businessId, conversationId, until, limit);
  }
}
