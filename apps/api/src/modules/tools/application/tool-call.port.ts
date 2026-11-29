import type { ToolCall } from '../domain/tool-call.entity.js';

export abstract class ToolCallPort {
  abstract save(toolCall: ToolCall): Promise<void>;
}
