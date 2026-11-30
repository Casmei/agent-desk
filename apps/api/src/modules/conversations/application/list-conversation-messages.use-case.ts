import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';
import {
  type ConversationMessage,
  type MessageCursor,
  MessagePort,
} from './message.port.js';

export interface ListConversationMessagesInput {
  businessId: string;
  conversationId: string;
  before: MessageCursor | null;
  limit: number;
}

export interface ConversationMessagePage {
  items: ConversationMessage[];
  /** Null on the page with the oldest message. */
  nextCursor: MessageCursor | null;
}

@Injectable()
export class ListConversationMessages {
  constructor(
    private readonly conversations: ConversationPort,
    private readonly messages: MessagePort,
  ) {}

  async execute(
    input: ListConversationMessagesInput,
  ): Promise<ConversationMessagePage> {
    const conversation = await this.conversations.findById(
      input.businessId,
      input.conversationId,
    );
    if (!conversation)
      throw new ConversationNotFoundError(input.conversationId);

    // One extra message tells whether there is an older page.
    const found = await this.messages.messagesOf({
      ...input,
      limit: input.limit + 1,
    });
    const items = found.slice(0, input.limit);
    const last = items.at(-1);
    const nextCursor =
      found.length > input.limit && last
        ? { sentAt: last.sentAt, id: last.id }
        : null;
    return { items, nextCursor };
  }
}
