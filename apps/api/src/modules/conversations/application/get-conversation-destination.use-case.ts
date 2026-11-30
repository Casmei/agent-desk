import { Injectable } from '@nestjs/common';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

@Injectable()
export class GetConversationDestination {
  constructor(private readonly conversations: ConversationPort) {}

  /** Where the messages of the conversation go: its connection and the contact address. */
  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<{ channelConnectionId: string; contactAddress: string }> {
    const destination = await this.conversations.destinationOf(
      businessId,
      conversationId,
    );
    if (!destination) throw new ConversationNotFoundError(conversationId);
    return destination;
  }
}
