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
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
