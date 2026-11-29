import { Injectable } from '@nestjs/common';
import { AgentPort } from './agent.port.js';

@Injectable()
export class FindAgentForNewConversations {
  constructor(private readonly agents: AgentPort) {}

  async execute(): Promise<{ agentId: string } | null> {
    const agents = await this.agents.list();
    const agent = agents.find((candidate) => candidate.takesNewConversations);
    return agent ? { agentId: agent.id } : null;
  }
}
