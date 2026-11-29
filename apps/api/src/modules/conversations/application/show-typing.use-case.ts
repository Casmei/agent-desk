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
    conversationId,
    durationMs,
  }: {
    conversationId: string;
    durationMs: number;
  }): Promise<void> {
    const destination = await this.conversations.destinationOf(conversationId);
    if (!destination) throw new ConversationNotFoundError(conversationId);
    await this.delivery.showTyping({ ...destination, durationMs });
  }
}
