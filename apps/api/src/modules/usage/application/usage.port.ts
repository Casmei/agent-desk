import type { Usage } from '../domain/usage.entity.js';

export abstract class UsagePort {
  abstract record(usage: Usage): Promise<void>;
  /** The cost of every call to the model in the conversation, in micro-dollars. */
  abstract costOfConversation(
    businessId: string,
    conversationId: string,
  ): Promise<number>;
  /** The cost of the calls of the agent since the given moment, in micro-dollars. */
  abstract costOfAgentSince(
    businessId: string,
    agentId: string,
    since: Date,
  ): Promise<number>;
}
