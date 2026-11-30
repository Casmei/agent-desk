import { Injectable } from '@nestjs/common';
import { type ContactMessage, MessagePort } from './message.port.js';

export type { ContactMessage } from './message.port.js';

@Injectable()
export class ListContactMessages {
  constructor(private readonly messages: MessagePort) {}

  /** The contact messages sent after `sentAfter` (all of them when it is null), oldest first. */
  execute({
    businessId,
    conversationId,
    sentAfter,
  }: {
    businessId: string;
    conversationId: string;
    sentAfter: Date | null;
  }): Promise<ContactMessage[]> {
    return this.messages.contactMessagesOf(
      businessId,
      conversationId,
      sentAfter,
    );
  }
}
