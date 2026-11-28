import type { Conversation } from '../domain/conversation.entity.js';

export abstract class ConversationPort {
  abstract findById(id: string): Promise<Conversation | null>;
  abstract findByContact(contactId: string): Promise<Conversation | null>;
  /** Returns the conversation already stored for the same contact, if there is one. */
  abstract addIfAbsent(conversation: Conversation): Promise<Conversation>;
}
