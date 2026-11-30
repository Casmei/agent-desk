import type { AgentRun } from '../domain/agent-run.entity.js';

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
}
