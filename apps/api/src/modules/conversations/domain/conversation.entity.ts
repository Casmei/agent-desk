import { randomUUIDv7 } from 'node:crypto';

export type ConversationOwner =
  { type: 'agent'; agentId: string } | { type: 'human' };

export const CONVERSATION_OWNERSHIP_REASONS = [
  'conversation_started',
  'release',
  'human_takeover',
  'customer_asked_for_human',
  'agent_cannot_help',
  'max_iterations_reached',
  'daily_limit_reached',
  'agent_run_failed',
  'spending_limit_reached',
  'message_blocked',
] as const;

/** Why an ownership started: the reason of the handoff or of the release. */
export type ConversationOwnershipReason =
  (typeof CONVERSATION_OWNERSHIP_REASONS)[number];

/** The reasons that hand the conversation over from the agent to the human (REQ-TL-07). */
export type HandoffReason = Exclude<
  ConversationOwnershipReason,
  'conversation_started' | 'release'
>;

/** The period in which an owner is in charge of the conversation. */
export interface ConversationOwnership {
  id: string;
  owner: ConversationOwner;
  reason: ConversationOwnershipReason;
  /** What the agent wrote for the human when it asked for the handoff. */
  summary: string | null;
  startedAt: Date;
}

export interface ConversationProps {
  id: string;
  businessId: string;
  channelConnectionId: string;
  contactId: string;
  ownership: ConversationOwnership;
  /** When the newest message was sent; it orders the inbox. */
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** A conversation always starts from a message, so it is born with that message's time. */
export type NewConversation = Pick<
  ConversationProps,
  'businessId' | 'channelConnectionId' | 'contactId' | 'lastMessageAt'
> & { owner: ConversationOwner };

export class Conversation {
  readonly id: string;
  readonly businessId: string;
  readonly channelConnectionId: string;
  readonly contactId: string;
  readonly ownership: ConversationOwnership;
  readonly lastMessageAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ConversationProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.channelConnectionId = props.channelConnectionId;
    this.contactId = props.contactId;
    this.ownership = props.ownership;
    this.lastMessageAt = props.lastMessageAt;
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
      businessId: input.businessId,
      channelConnectionId: input.channelConnectionId,
      contactId: input.contactId,
      ownership: {
        id: randomUUIDv7(),
        owner: input.owner,
        reason: 'conversation_started',
        summary: null,
        startedAt: now,
      },
      lastMessageAt: input.lastMessageAt,
      createdAt: now,
      updatedAt: now,
    });
  }
}
