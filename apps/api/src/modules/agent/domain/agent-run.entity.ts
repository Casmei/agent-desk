import { randomUUIDv7 } from 'node:crypto';

export type AgentRunStatus = 'running' | 'completed' | 'failed' | 'discarded';

export const AGENT_RUN_DISCARD_REASONS = [
  'human_takeover',
  'superseded_by_new_message',
  'sending_paused',
  'daily_limit_reached',
  'max_iterations_reached',
  'handoff_requested',
  'spending_limit_reached',
  'message_blocked',
] as const;

/** Why a run ended without sending its reply (`AgentRunDiscarded`). */
export type AgentRunDiscardReason = (typeof AGENT_RUN_DISCARD_REASONS)[number];

/** A run still `running` after this long is considered stuck (the process died in the middle). */
export const AGENT_RUN_TIMEOUT_MS = 5 * 60 * 1000;

export interface AgentRunProps {
  id: string;
  businessId: string;
  conversationId: string;
  agentId: string;
  status: AgentRunStatus;
  /** When the last contact message of the batch was sent; the next batch starts after it. */
  batchUntil: Date;
  startedAt: Date;
  finishedAt: Date | null;
  /** Set only when the status is `discarded`. */
  discardReason: AgentRunDiscardReason | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewAgentRun = Pick<
  AgentRunProps,
  'businessId' | 'conversationId' | 'agentId' | 'batchUntil'
>;

export class AgentRun {
  readonly id: string;
  readonly businessId: string;
  readonly conversationId: string;
  readonly agentId: string;
  readonly status: AgentRunStatus;
  readonly batchUntil: Date;
  readonly startedAt: Date;
  readonly finishedAt: Date | null;
  readonly discardReason: AgentRunDiscardReason | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: AgentRunProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.conversationId = props.conversationId;
    this.agentId = props.agentId;
    this.status = props.status;
    this.batchUntil = props.batchUntil;
    this.startedAt = props.startedAt;
    this.finishedAt = props.finishedAt;
    this.discardReason = props.discardReason;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static start(input: NewAgentRun): AgentRun {
    const now = new Date();
    return new AgentRun({
      id: randomUUIDv7(),
      businessId: input.businessId,
      conversationId: input.conversationId,
      agentId: input.agentId,
      status: 'running',
      batchUntil: input.batchUntil,
      startedAt: now,
      finishedAt: null,
      discardReason: null,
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

  discard(reason: AgentRunDiscardReason): AgentRun {
    return this.finishAs('discarded', reason);
  }

  private finishAs(
    status: AgentRunStatus,
    discardReason: AgentRunDiscardReason | null = null,
  ): AgentRun {
    const now = new Date();
    return new AgentRun({
      id: this.id,
      businessId: this.businessId,
      conversationId: this.conversationId,
      agentId: this.agentId,
      status,
      batchUntil: this.batchUntil,
      startedAt: this.startedAt,
      finishedAt: now,
      discardReason,
      createdAt: this.createdAt,
      updatedAt: now,
    });
  }
}
