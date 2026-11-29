import { randomUUIDv7 } from 'node:crypto';

export type AgentRunStatus = 'running' | 'completed' | 'failed';

/** A run still `running` after this long is considered stuck (the process died in the middle). */
export const AGENT_RUN_TIMEOUT_MS = 5 * 60 * 1000;

export interface AgentRunProps {
  id: string;
  conversationId: string;
  agentId: string;
  status: AgentRunStatus;
  /** When the last contact message of the batch was sent; the next batch starts after it. */
  batchUntil: Date;
  startedAt: Date;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewAgentRun = Pick<
  AgentRunProps,
  'conversationId' | 'agentId' | 'batchUntil'
>;

export class AgentRun {
  readonly id: string;
  readonly conversationId: string;
  readonly agentId: string;
  readonly status: AgentRunStatus;
  readonly batchUntil: Date;
  readonly startedAt: Date;
  readonly finishedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: AgentRunProps) {
    this.id = props.id;
    this.conversationId = props.conversationId;
    this.agentId = props.agentId;
    this.status = props.status;
    this.batchUntil = props.batchUntil;
    this.startedAt = props.startedAt;
    this.finishedAt = props.finishedAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static start(input: NewAgentRun): AgentRun {
    const now = new Date();
    return new AgentRun({
      id: randomUUIDv7(),
      conversationId: input.conversationId,
      agentId: input.agentId,
      status: 'running',
      batchUntil: input.batchUntil,
      startedAt: now,
      finishedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  complete(): AgentRun {
    return this.finishAs('completed');
  }

  fail(): AgentRun {
    return this.finishAs('failed');
  }

  private finishAs(status: AgentRunStatus): AgentRun {
    const now = new Date();
    return new AgentRun({
      id: this.id,
      conversationId: this.conversationId,
      agentId: this.agentId,
      status,
      batchUntil: this.batchUntil,
      startedAt: this.startedAt,
      finishedAt: now,
      createdAt: this.createdAt,
      updatedAt: now,
    });
  }
}
