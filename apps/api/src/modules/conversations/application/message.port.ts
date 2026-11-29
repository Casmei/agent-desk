import type {
  Message,
  MessageAuthor,
  MessageStatus,
} from '../domain/message.entity.js';

export interface MessageDelivery {
  messageId: string;
  channelConnectionId: string;
  contactAddress: string;
  text: string;
  status: MessageStatus;
}

export interface ContactMessage {
  id: string;
  content: string;
  sentAt: Date;
}

export interface ConversationHistoryMessage {
  author: MessageAuthor;
  content: string;
  /** An audio the MVP does not store nor transcribe; its content is only a placeholder. */
  isAudio: boolean;
  sentAt: Date;
}

/** Where a page of the thread ends: the next page has the messages sent right before this one. */
export interface MessageCursor {
  sentAt: Date;
  id: string;
}

export type ConversationMessage = Pick<
  Message,
  'id' | 'direction' | 'author' | 'content' | 'status' | 'sentAt'
> & {
  /** An audio the MVP does not store nor transcribe; its content is only a placeholder. */
  isAudio: boolean;
};

export type DeliveryOutcome =
  { status: 'sent'; externalId: string } | { status: 'failed' };

export abstract class MessagePort {
  /** Returns false, and stores nothing, when the connection already has a message with the same external id. */
  abstract addIfAbsent(message: Message): Promise<boolean>;
  abstract hasExternalId(
    channelConnectionId: string,
    externalId: string,
  ): Promise<boolean>;
  /** Whether an outbound message with this text still waits to be sent to the contact. */
  abstract hasPendingOutbound(input: {
    channelConnectionId: string;
    contactAddress: string;
    text: string;
  }): Promise<boolean>;
  abstract findDelivery(messageId: string): Promise<MessageDelivery | null>;
  /** The contact messages sent after `sentAfter` (all of them when it is null), oldest first. */
  abstract contactMessagesOf(
    conversationId: string,
    sentAfter: Date | null,
  ): Promise<ContactMessage[]>;
  /** The last `limit` messages sent up to `until`, oldest first. */
  abstract historyOf(
    conversationId: string,
    until: Date,
    limit: number,
  ): Promise<ConversationHistoryMessage[]>;
  /** A page of the thread, newest first. */
  abstract messagesOf(query: {
    conversationId: string;
    before: MessageCursor | null;
    limit: number;
  }): Promise<ConversationMessage[]>;
  abstract recordDelivery(
    messageId: string,
    outcome: DeliveryOutcome,
  ): Promise<void>;
  /** Agent messages of the connection sent, or waiting to be sent, since `since`. */
  abstract countAgentMessagesSince(
    channelConnectionId: string,
    since: Date,
  ): Promise<number>;
}
