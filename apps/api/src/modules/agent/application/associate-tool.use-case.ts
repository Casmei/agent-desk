import { Injectable } from '@nestjs/common';
import { ListToolsByIds } from '../../tools/application/list-tools-by-ids.use-case.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { AgentToolNotFoundError } from '../domain/agent-tool-not-found.error.js';
import { AgentToolPort } from './agent-tool.port.js';
import { AgentPort } from './agent.port.js';

export interface AgentToolInput {
  businessId: string;
  agentId: string;
  toolId: string;
}

@Injectable()
export class AssociateTool {
  constructor(
    private readonly agents: AgentPort,
    private readonly listToolsByIds: ListToolsByIds,
    private readonly agentTools: AgentToolPort,
  ) {}

  async execute({
    businessId,
    agentId,
    toolId,
  }: AgentToolInput): Promise<void> {
    if (!(await this.agents.findById(businessId, agentId))) {
      throw new AgentNotFoundError(agentId);
    }
    const [tool] = await this.listToolsByIds.execute({
      businessId,
      toolIds: [toolId],
    });
    if (!tool) throw new AgentToolNotFoundError(toolId);

    await this.agentTools.associate(businessId, agentId, toolId);
  }
}
