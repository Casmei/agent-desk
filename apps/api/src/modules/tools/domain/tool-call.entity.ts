import { randomUUIDv7 } from 'node:crypto';

export type ToolCallStatus = 'succeeded' | 'failed';

export type ToolCallOutcome =
  | { status: 'succeeded'; response: string }
  | { status: 'failed'; error: string; response: string | null };

export interface ToolCallProps {
  id: string;
  businessId: string;
  agentRunId: string;
  /** Null when the tool was removed after the call. */
  toolId: string | null;
  toolName: string;
  arguments: Record<string, unknown>;
  status: ToolCallStatus;
  response: string | null;
  /** Set only when the status is `failed`. */
  error: string | null;
  durationMs: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewToolCall extends Pick<
  ToolCallProps,
  | 'businessId'
  | 'agentRunId'
  | 'toolId'
  | 'toolName'
  | 'arguments'
  | 'durationMs'
> {
  outcome: ToolCallOutcome;
}

export class ToolCall {
  readonly id: string;
  readonly businessId: string;
  readonly agentRunId: string;
  readonly toolId: string | null;
  readonly toolName: string;
  readonly arguments: Record<string, unknown>;
  readonly status: ToolCallStatus;
  readonly response: string | null;
  readonly error: string | null;
  readonly durationMs: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ToolCallProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.agentRunId = props.agentRunId;
    this.toolId = props.toolId;
    this.toolName = props.toolName;
    this.arguments = props.arguments;
    this.status = props.status;
    this.response = props.response;
    this.error = props.error;
    this.durationMs = props.durationMs;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static record({ outcome, ...call }: NewToolCall): ToolCall {
    const now = new Date();
    return new ToolCall({
      ...call,
      id: randomUUIDv7(),
      status: outcome.status,
      response: outcome.response,
      error: outcome.status === 'failed' ? outcome.error : null,
      createdAt: now,
      updatedAt: now,
    });
  }
}
