import { randomUUIDv7 } from 'node:crypto';

export type ConversationOwner = { type: 'agent' } | { type: 'human' };

export interface ConversationProps {
  id: string;
  channelConnectionId: string;
  contactId: string;
  owner: ConversationOwner;
  createdAt: Date;
  updatedAt: Date;
}

export type NewConversation = Pick<
  ConversationProps,
  'channelConnectionId' | 'contactId'
>;

export class Conversation {
  readonly id: string;
  readonly channelConnectionId: string;
  readonly contactId: string;
  readonly owner: ConversationOwner;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ConversationProps) {
    this.id = props.id;
    this.channelConnectionId = props.channelConnectionId;
    this.contactId = props.contactId;
    this.owner = props.owner;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static start(input: NewConversation): Conversation {
    const now = new Date();
    return new Conversation({
      ...input,
      id: randomUUIDv7(),
      // No agent exists until M3, so a human is the only owner that can be in charge.
      owner: { type: 'human' },
      createdAt: now,
      updatedAt: now,
    });
  }
}
