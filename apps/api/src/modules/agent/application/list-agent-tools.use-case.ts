import { Injectable } from '@nestjs/common';
import { ListToolsByIds } from '../../tools/application/list-tools-by-ids.use-case.js';
import type { ToolOutput } from '../../tools/application/tool.port.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { AgentToolPort } from './agent-tool.port.js';
import { AgentPort } from './agent.port.js';

@Injectable()
export class ListAgentTools {
  constructor(
    private readonly agents: AgentPort,
    private readonly agentTools: AgentToolPort,
    private readonly listToolsByIds: ListToolsByIds,
  ) {}

  /** The tools associated with the agent, in the order they were associated. */
  async execute({
    businessId,
    agentId,
  }: {
    businessId: string;
    agentId: string;
  }): Promise<ToolOutput[]> {
    if (!(await this.agents.findById(businessId, agentId))) {
      throw new AgentNotFoundError(agentId);
    }
    const toolIds = await this.agentTools.toolIdsOf(businessId, agentId);
    return this.listToolsByIds.execute({ businessId, toolIds });
  }
}
