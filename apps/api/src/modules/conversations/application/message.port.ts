import type {
  AttachmentFileType,
  Message,
  MessageAttachment,
  MessageAuthor,
  MessageStatus,
} from '../domain/message.entity.js';

export interface MessageDelivery {
  messageId: string;
  channelConnectionId: string;
  contactAddress: string;
  /** The caption when the message carries an image. */
  text: string;
  image: { url: string } | null;
  status: MessageStatus;
}

export interface ContactMessage {
  id: string;
  content: string;
  sentAt: Date;
}

/** The earlier message a message replies to, as the reply shows it. */
export interface RepliedMessage {
  id: string;
  author: MessageAuthor;
  content: string;
  isAudio: boolean;
  /** An image was sent with the message; its content is the caption. */
  isImage: boolean;
  sentAt: Date;
}

export interface ConversationHistoryMessage {
  author: MessageAuthor;
  content: string;
  /** An audio the MVP does not store nor transcribe; its content is only a placeholder. */
  isAudio: boolean;
  /** An image was sent with the message; its content is the caption. */
  isImage: boolean;
  inReplyTo: RepliedMessage | null;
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
  /** A file sent with the message; the content is its caption. */
  attachment: { fileType: AttachmentFileType; url: string } | null;
  inReplyTo: RepliedMessage | null;
};

/** A message of the thread as stored: its attachment says where the file is, not how to read it. */
export type StoredConversationMessage = Omit<
  ConversationMessage,
  'attachment'
> & {
  attachment: Omit<MessageAttachment, 'id'> | null;
};

export type DeliveryOutcome =
  { status: 'sent'; externalId: string } | { status: 'failed' };

export abstract class MessagePort {
  /** Returns false, and stores nothing, when the connection already has a message with the same external id. */
  abstract addIfAbsent(message: Message): Promise<boolean>;
  abstract hasExternalId(
    businessId: string,
    channelConnectionId: string,
    externalId: string,
  ): Promise<boolean>;
  /** The id of the message of the conversation with this external id, or null when there is none. */
  abstract findIdByExternalId(
    businessId: string,
    conversationId: string,
    externalId: string,
  ): Promise<string | null>;
  /** Whether an outbound message with this text still waits to be sent to the contact. */
  abstract hasPendingOutbound(input: {
    businessId: string;
    channelConnectionId: string;
    contactAddress: string;
    text: string;
  }): Promise<boolean>;
  abstract findDelivery(
    businessId: string,
    messageId: string,
  ): Promise<MessageDelivery | null>;
  /** The contact messages sent after `sentAfter` (all of them when it is null), oldest first. */
  abstract contactMessagesOf(
    businessId: string,
    conversationId: string,
    sentAfter: Date | null,
  ): Promise<ContactMessage[]>;
  /** The last `limit` messages sent up to `until`, oldest first. */
  abstract historyOf(
    businessId: string,
    conversationId: string,
    until: Date,
    limit: number,
  ): Promise<ConversationHistoryMessage[]>;
  /** A page of the thread, newest first. */
  abstract messagesOf(query: {
    businessId: string;
    conversationId: string;
    before: MessageCursor | null;
    limit: number;
  }): Promise<StoredConversationMessage[]>;
  abstract recordDelivery(
    businessId: string,
    messageId: string,
    outcome: DeliveryOutcome,
  ): Promise<void>;
  /** Agent messages of the connection sent, or waiting to be sent, since `since`. */
  abstract countAgentMessagesSince(
    businessId: string,
    channelConnectionId: string,
    since: Date,
  ): Promise<number>;
}
