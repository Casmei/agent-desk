import type {
  Conversation,
  ConversationOwner,
} from '../domain/conversation.entity.js';

export abstract class ConversationPort {
  abstract findById(id: string): Promise<Conversation | null>;
  abstract findByContact(contactId: string): Promise<Conversation | null>;
  /** Where messages of the conversation go: its connection and the contact address. */
  abstract destinationOf(
    conversationId: string,
  ): Promise<{ channelConnectionId: string; contactAddress: string } | null>;
  /** Returns the conversation already stored for the same contact, if there is one. */
  abstract addIfAbsent(conversation: Conversation): Promise<Conversation>;
  /** The agent of the most recent agent ownership, open or closed. */
  abstract lastAgentOf(conversationId: string): Promise<string | null>;
  /** Closes the open ownership and opens one for the new owner, in one transaction. */
  abstract changeOwner(
    conversationId: string,
    owner: ConversationOwner,
  ): Promise<void>;
}
