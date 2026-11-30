import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { AgentChanges } from '../domain/agent.entity.js';
import { AgentCredentialNotFoundError } from '../domain/agent-credential-not-found.error.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';
import { LlmProvider } from './llm-provider.port.js';

export interface UpdateAgentInput extends AgentChanges {
  businessId: string;
  agentId: string;
}

@Injectable()
export class UpdateAgent {
  constructor(
    private readonly agents: AgentPort,
    private readonly findCredential: FindCredential,
    private readonly llm: LlmProvider,
  ) {}

  async execute({
    businessId,
    agentId,
    ...changes
  }: UpdateAgentInput): Promise<AgentOutput> {
    const agent = await this.agents.findById(businessId, agentId);
    if (!agent) throw new AgentNotFoundError(agentId);
    if (changes.credentialId) {
      await this.ensureCredentialExists(businessId, changes.credentialId);
    }

    const updated = agent.update(changes);
    await this.agents.save(updated);
    return toAgentOutput(updated);
  }

  private async ensureCredentialExists(
    businessId: string,
    credentialId: string,
  ): Promise<void> {
    const credential = await this.findCredential.execute({
      businessId,
      credentialId,
      type: this.llm.credentialType,
    });
    if (!credential) throw new AgentCredentialNotFoundError(credentialId);
  }
}
