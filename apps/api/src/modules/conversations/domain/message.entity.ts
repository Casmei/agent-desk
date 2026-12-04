import { randomUUIDv7 } from 'node:crypto';

export type MessageContent = { type: 'text'; text: string } | { type: 'audio' };
export type MessageDirection = 'inbound' | 'outbound';
export type MessageAuthor = 'contact' | 'agent' | 'human';
export type MessageStatus = 'received' | 'pending' | 'sent' | 'failed';
export type AttachmentFileType = 'image';

/** A file sent with the message; the message content is its caption. */
export interface MessageAttachment {
  id: string;
  fileType: AttachmentFileType;
  /** Where the file was sent from; it may expire. */
  externalUrl: string;
  /** Where our copy of the file is stored; null when it could not be copied. */
  storageKey: string | null;
}

// No audio is stored or transcribed in the MVP; the agent and the inbox read this text.
export const AUDIO_CONTENT = '[mensagem em áudio]';

export interface MessageProps {
  id: string;
  businessId: string;
  channelConnectionId: string;
  conversationId: string;
  externalId: string | null;
  direction: MessageDirection;
  author: MessageAuthor;
  status: MessageStatus;
  content: string;
  attachment: MessageAttachment | null;
  /** The earlier message of the conversation this one replies to. */
  inReplyToMessageId: string | null;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OutgoingMessage {
  businessId: string;
  channelConnectionId: string;
  conversationId: string;
  author: 'agent' | 'human';
  text: string;
  /** An image that goes with the text, which becomes its caption. */
  image?: { url: string; storageKey: string | null };
}

export interface ReceivedMessage {
  businessId: string;
  channelConnectionId: string;
  conversationId: string;
  externalId: string;
  content: MessageContent;
  inReplyToMessageId?: string | null;
  sentAt: Date;
}

export class Message {
  readonly id: string;
  readonly businessId: string;
  readonly channelConnectionId: string;
  readonly conversationId: string;
  readonly externalId: string | null;
  readonly direction: MessageDirection;
  readonly author: MessageAuthor;
  readonly status: MessageStatus;
  readonly content: string;
  readonly attachment: MessageAttachment | null;
  readonly inReplyToMessageId: string | null;
  readonly sentAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: MessageProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.channelConnectionId = props.channelConnectionId;
    this.conversationId = props.conversationId;
    this.externalId = props.externalId;
    this.direction = props.direction;
    this.author = props.author;
    this.status = props.status;
    this.content = props.content;
    this.attachment = props.attachment;
    this.inReplyToMessageId = props.inReplyToMessageId;
    this.sentAt = props.sentAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static receive(input: ReceivedMessage): Message {
    const now = new Date();
    return new Message({
      ...input,
      id: randomUUIDv7(),
      direction: 'inbound',
      author: 'contact',
      status: 'received',
      content: textOf(input.content),
      attachment: null,
      inReplyToMessageId: input.inReplyToMessageId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** A message the human sent from the business number, outside the system (REQ-CV-03). */
  static receiveOwn(input: ReceivedMessage): Message {
    const now = new Date();
    return new Message({
      ...input,
      id: randomUUIDv7(),
      direction: 'outbound',
      author: 'human',
      status: 'sent',
      content: textOf(input.content),
      attachment: null,
      inReplyToMessageId: input.inReplyToMessageId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static send(input: OutgoingMessage): Message {
    const now = new Date();
    return new Message({
      id: randomUUIDv7(),
      businessId: input.businessId,
      channelConnectionId: input.channelConnectionId,
      conversationId: input.conversationId,
      externalId: null,
      direction: 'outbound',
      author: input.author,
      status: 'pending',
      content: input.text,
      attachment: input.image
        ? {
            id: randomUUIDv7(),
            fileType: 'image',
            externalUrl: input.image.url,
            storageKey: input.image.storageKey,
          }
        : null,
      inReplyToMessageId: null,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }
}

function textOf(content: MessageContent): string {
  return content.type === 'text' ? content.text : AUDIO_CONTENT;
}
