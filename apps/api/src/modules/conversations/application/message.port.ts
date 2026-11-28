import type { Message, MessageStatus } from '../domain/message.entity.js';

export interface MessageDelivery {
  messageId: string;
  channelConnectionId: string;
  contactAddress: string;
  text: string;
  status: MessageStatus;
}

export type DeliveryOutcome =
  { status: 'sent'; externalId: string } | { status: 'failed' };

export abstract class MessagePort {
  /** Does nothing when the connection already has a message with the same external id. */
  abstract addIfAbsent(message: Message): Promise<void>;
  abstract findDelivery(messageId: string): Promise<MessageDelivery | null>;
  abstract recordDelivery(
    messageId: string,
    outcome: DeliveryOutcome,
  ): Promise<void>;
}
