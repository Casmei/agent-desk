import type {
  Conversation,
  ConversationOwner,
  ConversationOwnership,
  ConversationOwnershipReason,
} from '../domain/conversation.entity.js';
import type { MessageAuthor, MessageStatus } from '../domain/message.entity.js';

/** Where a page of the inbox ends: the next page starts right after this conversation. */
export interface ConversationListCursor {
  lastMessageAt: Date;
  id: string;
}

export interface ConversationListQuery {
  businessId: string;
  /** The user whose reads decide which conversations are unread. */
  userId: string;
  /** Matches the contact's name, phone or address, or the text of any message, ignoring case and accents. */
  search: string | null;
  owner: ConversationOwner['type'] | null;
  before: ConversationListCursor | null;
  limit: number;
}

/** What the inbox shows of a conversation, in the list and on top of the thread. */
export interface ConversationSummary {
  id: string;
  channelConnectionId: string;
  lastMessageAt: Date;
  contact: {
    id: string;
    address: string;
    details: Record<string, unknown>;
  };
  lastMessage: {
    author: MessageAuthor;
    content: string;
    isAudio: boolean;
    status: MessageStatus;
    sentAt: Date;
  };
  owner: ConversationOwner;
}

/** A conversation in the inbox list, with whether the user has a message they have not read. */
export interface ConversationListItem extends ConversationSummary {
  unread: boolean;
}

/** An ownership of the history: closed ones have `endedAt`; the open one, the current owner, has null. */
export type ConversationOwnershipEntry = Omit<ConversationOwnership, 'id'> & {
  endedAt: Date | null;
};

export abstract class ConversationPort {
  abstract findById(
    businessId: string,
    id: string,
  ): Promise<Conversation | null>;
  abstract findByContact(
    businessId: string,
    contactId: string,
  ): Promise<Conversation | null>;
  /** Where messages of the conversation go: its connection and the contact address. */
  abstract destinationOf(
    businessId: string,
    conversationId: string,
  ): Promise<{ channelConnectionId: string; contactAddress: string } | null>;
  /** Returns the conversation already stored for the same contact, if there is one. */
  abstract addIfAbsent(conversation: Conversation): Promise<Conversation>;
  /** The agent of the most recent agent ownership, open or closed. */
  abstract lastAgentOf(
    businessId: string,
    conversationId: string,
  ): Promise<string | null>;
  /** Closes the open ownership and opens one for the new owner, in one transaction. */
  abstract changeOwner(
    businessId: string,
    conversationId: string,
    owner: ConversationOwner,
    reason: ConversationOwnershipReason,
    summary?: string | null,
  ): Promise<void>;
  /** Moves the conversation to the time of a new message; a message older than the last one changes nothing. */
  abstract touch(
    businessId: string,
    conversationId: string,
    sentAt: Date,
  ): Promise<void>;
  /** Conversations by their last message, newest first. */
  abstract list(query: ConversationListQuery): Promise<ConversationListItem[]>;
  abstract findSummary(
    businessId: string,
    id: string,
  ): Promise<ConversationSummary | null>;
  /** Records when the user read the conversation, replacing their previous read. */
  abstract markRead(
    businessId: string,
    conversationId: string,
    userId: string,
    readAt: Date,
  ): Promise<void>;
  /** Every ownership of the conversation, oldest first. */
  abstract ownershipsOf(
    businessId: string,
    conversationId: string,
  ): Promise<ConversationOwnershipEntry[]>;
}
