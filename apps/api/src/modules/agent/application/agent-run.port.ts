import type {
  AgentRun,
  AgentRunDiscardReason,
} from '../domain/agent-run.entity.js';

/** How the runs started in a time window ended, for the home screen. */
export interface AgentRunInsights {
  /** Finished runs; running ones are left out. */
  total: number;
  completed: number;
  discarded: number;
  failed: number;
  /** Most frequent first. */
  discardsByReason: { reason: AgentRunDiscardReason; count: number }[];
}

export abstract class AgentRunPort {
  abstract lastOf(
    businessId: string,
    conversationId: string,
  ): Promise<AgentRun | null>;
  /** Stores the run and returns true, or returns false when the conversation already has a running one. */
  abstract startIfIdle(run: AgentRun): Promise<boolean>;
  /** Stores the status and the end of a finished run. */
  abstract finish(run: AgentRun): Promise<void>;
  /** Fails the run of the conversation that is still running since before `startedBefore`. */
  abstract failStale(
    businessId: string,
    conversationId: string,
    startedBefore: Date,
  ): Promise<void>;
  /** How many of the latest finished runs of the conversation were superseded by a new message, in a row. */
  abstract consecutiveSupersededOf(
    businessId: string,
    conversationId: string,
  ): Promise<number>;
  /** The completed runs of the conversation started at or after `since`, oldest first. */
  abstract findCompletedSince(
    businessId: string,
    conversationId: string,
    since: Date,
  ): Promise<AgentRun[]>;
  /** How the runs started in `[from, to)` ended. */
  abstract insights(
    businessId: string,
    from: Date,
    to: Date,
  ): Promise<AgentRunInsights>;
}
