import type { AgentRun } from '../domain/agent-run.entity.js';

export abstract class AgentRunPort {
  abstract lastOf(conversationId: string): Promise<AgentRun | null>;
  /** Stores the run and returns true, or returns false when the conversation already has a running one. */
  abstract startIfIdle(run: AgentRun): Promise<boolean>;
}
