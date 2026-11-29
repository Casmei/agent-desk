import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { AgentChanges } from '../domain/agent.entity.js';
import { AgentCredentialNotFoundError } from '../domain/agent-credential-not-found.error.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';
import { LlmProvider } from './llm-provider.port.js';

export interface UpdateAgentInput extends AgentChanges {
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
    agentId,
    ...changes
  }: UpdateAgentInput): Promise<AgentOutput> {
    const agent = await this.agents.findById(agentId);
    if (!agent) throw new AgentNotFoundError(agentId);
    if (changes.credentialId) {
      await this.ensureCredentialExists(changes.credentialId);
    }

    const updated = agent.update(changes);
    await this.agents.save(updated);
    return toAgentOutput(updated);
  }

  private async ensureCredentialExists(credentialId: string): Promise<void> {
    const credential = await this.findCredential.execute({
      credentialId,
      type: this.llm.credentialType,
    });
    if (!credential) throw new AgentCredentialNotFoundError(credentialId);
  }
}
