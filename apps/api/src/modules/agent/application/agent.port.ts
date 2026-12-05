import type { Agent } from '../domain/agent.entity.js';

export abstract class AgentPort {
  abstract list(businessId: string): Promise<Agent[]>;
  abstract findById(businessId: string, id: string): Promise<Agent | null>;
  /** Inserts a new agent or stores the changes of an existing one. */
  abstract save(agent: Agent): Promise<void>;
}

export type AgentOutput = Pick<
  Agent,
  | 'id'
  | 'name'
  | 'model'
  | 'instructions'
  | 'historyMessageCount'
  | 'maxIterations'
  | 'maxInterruptions'
  | 'takesNewConversations'
  | 'credentialId'
  | 'spendingLimitPerConversationMicroUsd'
  | 'spendingLimitPerDayMicroUsd'
  | 'createdAt'
  | 'updatedAt'
>;

export function toAgentOutput(agent: Agent): AgentOutput {
  return {
    id: agent.id,
    name: agent.name,
    model: agent.model,
    instructions: agent.instructions,
    historyMessageCount: agent.historyMessageCount,
    maxIterations: agent.maxIterations,
    maxInterruptions: agent.maxInterruptions,
    takesNewConversations: agent.takesNewConversations,
    credentialId: agent.credentialId,
    spendingLimitPerConversationMicroUsd:
      agent.spendingLimitPerConversationMicroUsd,
    spendingLimitPerDayMicroUsd: agent.spendingLimitPerDayMicroUsd,
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt,
  };
}
