import { Injectable, Logger } from '@nestjs/common';
import { Agent, type NewAgent } from '../domain/agent.entity.js';
import { AgentAlreadyExistsError } from '../domain/agent-already-exists.error.js';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';

@Injectable()
export class CreateAgent {
  private readonly logger = new Logger(CreateAgent.name);

  constructor(private readonly agents: AgentPort) {}

  async execute(input: NewAgent): Promise<AgentOutput> {
    const existing = await this.agents.list();
    if (existing.length > 0) throw new AgentAlreadyExistsError();

    const agent = Agent.create(input);
    await this.agents.save(agent);

    this.logger.log('agent created', { agentId: agent.id });
    return toAgentOutput(agent);
  }
}
