import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Agent, type NewAgent } from '../domain/agent.entity.js';
import { AgentAlreadyExistsError } from '../domain/agent-already-exists.error.js';
import { AgentCredentialNotFoundError } from '../domain/agent-credential-not-found.error.js';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';
import { LlmProvider } from './llm-provider.port.js';

@Injectable()
export class CreateAgent {
  private readonly logger = new Logger(CreateAgent.name);

  constructor(
    private readonly agents: AgentPort,
    private readonly findCredential: FindCredential,
    private readonly llm: LlmProvider,
  ) {}

  async execute(input: NewAgent): Promise<AgentOutput> {
    const existing = await this.agents.list(input.businessId);
    if (existing.length > 0) throw new AgentAlreadyExistsError();
    if (input.credentialId) {
      await this.ensureCredentialExists(input.businessId, input.credentialId);
    }

    const agent = Agent.create(input);
    await this.agents.save(agent);

    this.logger.log('agent created', {
      businessId: agent.businessId,
      agentId: agent.id,
    });
    return toAgentOutput(agent);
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
