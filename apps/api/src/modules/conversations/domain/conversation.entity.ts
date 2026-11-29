import { randomUUIDv7 } from 'node:crypto';

export type ConversationOwner =
  { type: 'agent'; agentId: string } | { type: 'human' };

/** The period in which an owner is in charge of the conversation. */
export interface ConversationOwnership {
  id: string;
  owner: ConversationOwner;
  startedAt: Date;
}

export interface ConversationProps {
  id: string;
  channelConnectionId: string;
  contactId: string;
  ownership: ConversationOwnership;
  createdAt: Date;
  updatedAt: Date;
}

export type NewConversation = Pick<
  ConversationProps,
  'channelConnectionId' | 'contactId'
> & { owner: ConversationOwner };

export class Conversation {
  readonly id: string;
  readonly channelConnectionId: string;
  readonly contactId: string;
  readonly ownership: ConversationOwnership;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ConversationProps) {
    this.id = props.id;
    this.channelConnectionId = props.channelConnectionId;
    this.contactId = props.contactId;
    this.ownership = props.ownership;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get owner(): ConversationOwner {
    return this.ownership.owner;
  }

  static start(input: NewConversation): Conversation {
    const now = new Date();
    return new Conversation({
      id: randomUUIDv7(),
      channelConnectionId: input.channelConnectionId,
      contactId: input.contactId,
      ownership: { id: randomUUIDv7(), owner: input.owner, startedAt: now },
      createdAt: now,
      updatedAt: now,
    });
  }
}
