import { Injectable } from '@nestjs/common';
import type { AgentChanges } from '../domain/agent.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';

export interface UpdateAgentInput extends AgentChanges {
  agentId: string;
}

@Injectable()
export class UpdateAgent {
  constructor(private readonly agents: AgentPort) {}

  async execute({
    agentId,
    ...changes
  }: UpdateAgentInput): Promise<AgentOutput> {
    const agent = await this.agents.findById(agentId);
    if (!agent) throw new AgentNotFoundError(agentId);

    const updated = agent.update(changes);
    await this.agents.save(updated);
    return toAgentOutput(updated);
  }
}
