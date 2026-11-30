import { Injectable } from '@nestjs/common';
import { AgentToolPort } from './agent-tool.port.js';
import type { AgentToolInput } from './associate-tool.use-case.js';

@Injectable()
export class DissociateTool {
  constructor(private readonly agentTools: AgentToolPort) {}

  async execute({
    businessId,
    agentId,
    toolId,
  }: AgentToolInput): Promise<void> {
    await this.agentTools.dissociate(businessId, agentId, toolId);
  }
}
