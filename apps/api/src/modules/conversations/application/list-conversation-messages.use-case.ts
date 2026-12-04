import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { AttachmentStoragePort } from './attachment-storage.port.js';
import { ConversationPort } from './conversation.port.js';
import {
  type ConversationMessage,
  type MessageCursor,
  MessagePort,
  type StoredConversationMessage,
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
    private readonly storage: AttachmentStoragePort,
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
    return {
      items: await Promise.all(items.map((message) => this.readable(message))),
      nextCursor,
    };
  }

  private async readable({
    attachment,
    ...message
  }: StoredConversationMessage): Promise<ConversationMessage> {
    if (!attachment) return { ...message, attachment: null };
    return {
      ...message,
      attachment: {
        fileType: attachment.fileType,
        url: attachment.storageKey
          ? await this.storage.urlOf(attachment.storageKey)
          : attachment.externalUrl,
      },
    };
  }
}
