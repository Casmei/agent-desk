import { Injectable } from '@nestjs/common';
import {
  type ConversationListCursor,
  type ConversationListItem,
  type ConversationListQuery,
  ConversationPort,
} from './conversation.port.js';

export type ListConversationsInput = ConversationListQuery;

export interface ConversationListPage {
  items: ConversationListItem[];
  /** Null on the last page. */
  nextCursor: ConversationListCursor | null;
}

@Injectable()
export class ListConversations {
  constructor(private readonly conversations: ConversationPort) {}

  async execute(input: ListConversationsInput): Promise<ConversationListPage> {
    // One extra conversation tells whether there is a next page.
    const found = await this.conversations.list({
      ...input,
      limit: input.limit + 1,
    });
    const items = found.slice(0, input.limit);
    const last = items.at(-1);
    const nextCursor =
      found.length > input.limit && last
        ? { lastMessageAt: last.lastMessageAt, id: last.id }
        : null;
    return { items, nextCursor };
  }
}
