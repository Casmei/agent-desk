import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';
import { MessageDeliveryPort } from './message-delivery.port.js';

@Injectable()
export class ShowTyping {
  constructor(
    private readonly conversations: ConversationPort,
    private readonly delivery: MessageDeliveryPort,
  ) {}

  async execute({
    businessId,
    conversationId,
    durationMs,
  }: {
    businessId: string;
    conversationId: string;
    durationMs: number;
  }): Promise<void> {
    const destination = await this.conversations.destinationOf(
      businessId,
      conversationId,
    );
    if (!destination) throw new ConversationNotFoundError(conversationId);
    await this.delivery.showTyping({
      businessId,
      ...destination,
      durationMs,
    });
  }
}
