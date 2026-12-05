import { randomUUIDv7 } from 'node:crypto';

export interface UsageProps {
  id: string;
  businessId: string;
  agentRunId: string;
  conversationId: string;
  agentId: string;
  /** The model that answered, as the provider reports it. */
  model: string;
  promptTokens: number;
  completionTokens: number;
  costMicroUsd: number;
  createdAt: Date;
  updatedAt: Date;
}

export type NewUsage = Omit<UsageProps, 'id' | 'createdAt' | 'updatedAt'>;

/** What one call to the model spent. */
export class Usage {
  readonly id: string;
  readonly businessId: string;
  readonly agentRunId: string;
  readonly conversationId: string;
  readonly agentId: string;
  readonly model: string;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly costMicroUsd: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: UsageProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.agentRunId = props.agentRunId;
    this.conversationId = props.conversationId;
    this.agentId = props.agentId;
    this.model = props.model;
    this.promptTokens = props.promptTokens;
    this.completionTokens = props.completionTokens;
    this.costMicroUsd = props.costMicroUsd;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static record(input: NewUsage): Usage {
    const now = new Date();
    return new Usage({
      ...input,
      id: randomUUIDv7(),
      createdAt: now,
      updatedAt: now,
    });
  }
}
