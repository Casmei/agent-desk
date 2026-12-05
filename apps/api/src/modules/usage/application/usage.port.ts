import type { Usage } from '../domain/usage.entity.js';

/** What the agent spent in a time window, for the home screen. */
export interface UsageInsights {
  costMicroUsd: number;
  promptTokens: number;
  completionTokens: number;
  /** Distinct conversations with a call to the model in the window. */
  conversationsWithUsage: number;
  /** When the business's first call to the model was recorded, whatever the window; null if none. */
  recordedSince: Date | null;
}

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
  /** What was spent in `[from, to)`. */
  abstract insights(
    businessId: string,
    from: Date,
    to: Date,
  ): Promise<UsageInsights>;
}
