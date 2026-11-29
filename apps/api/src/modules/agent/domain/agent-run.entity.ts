import { randomUUIDv7 } from 'node:crypto';

// Only `running` exists until the run is executed (M3.5) and can be discarded (M3.6) or fail (M6).
export type AgentRunStatus = 'running';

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
}
