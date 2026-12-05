import { randomUUIDv7 } from 'node:crypto';

export interface AgentProps {
  id: string;
  businessId: string;
  name: string;
  model: string;
  instructions: string;
  historyMessageCount: number;
  maxIterations: number;
  maxInterruptions: number;
  takesNewConversations: boolean;
  credentialId: string | null;
  /** `SpendingLimit` per conversation; null means no limit. */
  spendingLimitPerConversationMicroUsd: number | null;
  /** `SpendingLimit` of the agent per day; null means no limit. */
  spendingLimitPerDayMicroUsd: number | null;
  createdAt: Date;
  updatedAt: Date;
}

type AgentSettings = Omit<
  AgentProps,
  'id' | 'businessId' | 'createdAt' | 'updatedAt'
>;

// An absent field keeps the current value (or the default, on creation), so the
// HTTP layer can pass optional fields through.
export type AgentChanges = {
  [K in keyof AgentSettings]?: AgentSettings[K] | undefined;
};

export type NewAgent = Pick<AgentProps, 'businessId'> &
  Pick<AgentSettings, 'name' | 'model' | 'instructions'> &
  AgentChanges;

export class Agent {
  readonly id: string;
  readonly businessId: string;
  readonly name: string;
  readonly model: string;
  readonly instructions: string;
  readonly historyMessageCount: number;
  readonly maxIterations: number;
  readonly maxInterruptions: number;
  readonly takesNewConversations: boolean;
  readonly credentialId: string | null;
  readonly spendingLimitPerConversationMicroUsd: number | null;
  readonly spendingLimitPerDayMicroUsd: number | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: AgentProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.name = props.name;
    this.model = props.model;
    this.instructions = props.instructions;
    this.historyMessageCount = props.historyMessageCount;
    this.maxIterations = props.maxIterations;
    this.maxInterruptions = props.maxInterruptions;
    this.takesNewConversations = props.takesNewConversations;
    this.credentialId = props.credentialId;
    this.spendingLimitPerConversationMicroUsd =
      props.spendingLimitPerConversationMicroUsd;
    this.spendingLimitPerDayMicroUsd = props.spendingLimitPerDayMicroUsd;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewAgent): Agent {
    const now = new Date();
    return new Agent({
      id: randomUUIDv7(),
      businessId: input.businessId,
      name: input.name,
      model: input.model,
      instructions: input.instructions,
      historyMessageCount: input.historyMessageCount ?? 20,
      maxIterations: input.maxIterations ?? 5,
      maxInterruptions: input.maxInterruptions ?? 3,
      takesNewConversations: input.takesNewConversations ?? true,
      credentialId: input.credentialId ?? null,
      spendingLimitPerConversationMicroUsd:
        input.spendingLimitPerConversationMicroUsd ?? null,
      spendingLimitPerDayMicroUsd: input.spendingLimitPerDayMicroUsd ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(changes: AgentChanges): Agent {
    return new Agent({
      id: this.id,
      businessId: this.businessId,
      name: changes.name ?? this.name,
      model: changes.model ?? this.model,
      instructions: changes.instructions ?? this.instructions,
      historyMessageCount:
        changes.historyMessageCount ?? this.historyMessageCount,
      maxIterations: changes.maxIterations ?? this.maxIterations,
      maxInterruptions: changes.maxInterruptions ?? this.maxInterruptions,
      takesNewConversations:
        changes.takesNewConversations ?? this.takesNewConversations,
      credentialId: changes.credentialId ?? this.credentialId,
      // Null clears a limit, so only an absent field keeps the current one.
      spendingLimitPerConversationMicroUsd:
        changes.spendingLimitPerConversationMicroUsd === undefined
          ? this.spendingLimitPerConversationMicroUsd
          : changes.spendingLimitPerConversationMicroUsd,
      spendingLimitPerDayMicroUsd:
        changes.spendingLimitPerDayMicroUsd === undefined
          ? this.spendingLimitPerDayMicroUsd
          : changes.spendingLimitPerDayMicroUsd,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
