import { Injectable } from '@nestjs/common';
import { AgentPort } from './agent.port.js';

@Injectable()
export class FindAgentForNewConversations {
  constructor(private readonly agents: AgentPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<{ agentId: string } | null> {
    const agents = await this.agents.list(businessId);
    const agent = agents.find((candidate) => candidate.takesNewConversations);
    return agent ? { agentId: agent.id } : null;
  }
}
