import { Injectable } from '@nestjs/common';
import type { ToolCall } from '../domain/tool-call.entity.js';
import { ToolCallPort } from './tool-call.port.js';

export type ToolCallOutput = Pick<
  ToolCall,
  | 'id'
  | 'agentRunId'
  | 'toolName'
  | 'arguments'
  | 'status'
  | 'response'
  | 'error'
  | 'createdAt'
>;

@Injectable()
export class ListToolCallsByAgentRuns {
  constructor(private readonly toolCalls: ToolCallPort) {}

  /** The calls made by the given runs, in call order. */
  async execute({
    businessId,
    agentRunIds,
  }: {
    businessId: string;
    agentRunIds: string[];
  }): Promise<ToolCallOutput[]> {
    if (agentRunIds.length === 0) return [];
    const calls = await this.toolCalls.findByAgentRunIds(
      businessId,
      agentRunIds,
    );
    return calls.map((call) => ({
      id: call.id,
      agentRunId: call.agentRunId,
      toolName: call.toolName,
      arguments: call.arguments,
      status: call.status,
      response: call.response,
      error: call.error,
      createdAt: call.createdAt,
    }));
  }
}
