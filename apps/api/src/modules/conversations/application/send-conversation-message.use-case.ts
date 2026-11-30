import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { Message } from '../domain/message.entity.js';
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
  constructor(
    private readonly conversations: ConversationPort,
    private readonly messages: MessagePort,
    private readonly delivery: MessageDeliveryPort,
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
      ...(input.image && { image: input.image }),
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
}
