import type { ToolCall } from '../domain/tool-call.entity.js';

export abstract class ToolCallPort {
  abstract save(toolCall: ToolCall): Promise<void>;
  /** The calls made by the given runs, in call order. */
  abstract findByAgentRunIds(
    businessId: string,
    agentRunIds: string[],
  ): Promise<ToolCall[]>;
}
