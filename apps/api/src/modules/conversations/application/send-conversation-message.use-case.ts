import { randomUUIDv7 } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { Message } from '../domain/message.entity.js';
import { AttachmentStoragePort } from './attachment-storage.port.js';
import { ConversationPort } from './conversation.port.js';
import { MessageDeliveryPort } from './message-delivery.port.js';
import { MessagePort } from './message.port.js';

export interface SendConversationMessageInput {
  businessId: string;
  conversationId: string;
  author: 'agent' | 'human';
  text: string;
  /** An image that goes with the text, which becomes its caption. */
  image?: { url: string };
}

export type MessageOutput = Pick<
  Message,
  | 'id'
  | 'conversationId'
  | 'direction'
  | 'author'
  | 'status'
  | 'content'
  | 'sentAt'
>;

@Injectable()
export class SendConversationMessage {
  private readonly logger = new Logger(SendConversationMessage.name);

  constructor(
    private readonly conversations: ConversationPort,
    private readonly messages: MessagePort,
    private readonly delivery: MessageDeliveryPort,
    private readonly storage: AttachmentStoragePort,
  ) {}

  async execute(input: SendConversationMessageInput): Promise<MessageOutput> {
    const conversation = await this.conversations.findById(
      input.businessId,
      input.conversationId,
    );
    if (!conversation)
      throw new ConversationNotFoundError(input.conversationId);

    const message = Message.send({
      businessId: input.businessId,
      channelConnectionId: conversation.channelConnectionId,
      conversationId: conversation.id,
      author: input.author,
      text: input.text,
      ...(input.image && {
        image: {
          url: input.image.url,
          storageKey: await this.storeCopy(input, input.image.url),
        },
      }),
    });
    await this.messages.addIfAbsent(message);
    await this.conversations.touch(
      input.businessId,
      conversation.id,
      message.sentAt,
    );
    await this.delivery.schedule({
      businessId: input.businessId,
      messageId: message.id,
    });

    return {
      id: message.id,
      conversationId: message.conversationId,
      direction: message.direction,
      author: message.author,
      status: message.status,
      content: message.content,
      sentAt: message.sentAt,
    };
  }

  /** The panel shows the copy, because the original URL may expire (signed URLs). */
  private async storeCopy(
    input: SendConversationMessageInput,
    url: string,
  ): Promise<string | null> {
    const key = `${input.businessId}/${randomUUIDv7()}`;
    try {
      await this.storage.copyFrom(url, key);
      return key;
    } catch (error) {
      // The contact still gets the image: the provider downloads it from the original URL.
      this.logger.warn('attachment copy failed', {
        conversationId: input.conversationId,
        reason: (error as Error).message,
      });
      return null;
    }
  }
}
