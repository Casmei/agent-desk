import { randomUUIDv7 } from 'node:crypto';

export type MessageContent = { type: 'text'; text: string } | { type: 'audio' };
export type MessageDirection = 'inbound' | 'outbound';
export type MessageAuthor = 'contact' | 'agent' | 'human';

// No audio is stored or transcribed in the MVP; the agent and the inbox read this text.
export const AUDIO_CONTENT = '[mensagem em áudio]';

export interface MessageProps {
  id: string;
  channelConnectionId: string;
  conversationId: string;
  externalId: string;
  direction: MessageDirection;
  author: MessageAuthor;
  content: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReceivedMessage {
  channelConnectionId: string;
  conversationId: string;
  externalId: string;
  content: MessageContent;
  sentAt: Date;
}

export class Message {
  readonly id: string;
  readonly channelConnectionId: string;
  readonly conversationId: string;
  readonly externalId: string;
  readonly direction: MessageDirection;
  readonly author: MessageAuthor;
  readonly content: string;
  readonly sentAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: MessageProps) {
    this.id = props.id;
    this.channelConnectionId = props.channelConnectionId;
    this.conversationId = props.conversationId;
    this.externalId = props.externalId;
    this.direction = props.direction;
    this.author = props.author;
    this.content = props.content;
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
      content:
        input.content.type === 'text' ? input.content.text : AUDIO_CONTENT,
      createdAt: now,
      updatedAt: now,
    });
  }
}
