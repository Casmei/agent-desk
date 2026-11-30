import { Injectable } from '@nestjs/common';
import { type AgentOutput, AgentPort, toAgentOutput } from './agent.port.js';

@Injectable()
export class ListAgents {
  constructor(private readonly agents: AgentPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<AgentOutput[]> {
    const agents = await this.agents.list(businessId);
    return agents.map(toAgentOutput);
  }
}
