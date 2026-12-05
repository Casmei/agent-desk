import { Injectable } from '@nestjs/common';
import { type AgentRunInsights, AgentRunPort } from './agent-run.port.js';

@Injectable()
export class GetAgentRunInsights {
  constructor(private readonly agentRuns: AgentRunPort) {}

  execute(input: {
    businessId: string;
    from: Date;
    to: Date;
  }): Promise<AgentRunInsights> {
    return this.agentRuns.insights(input.businessId, input.from, input.to);
  }
}
