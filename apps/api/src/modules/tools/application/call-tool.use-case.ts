import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { Tool } from '../domain/tool.entity.js';
import { ToolCall, type ToolCallOutcome } from '../domain/tool-call.entity.js';
import { ToolCallPort } from './tool-call.port.js';
import { ToolCaller, type ToolResponse } from './tool-caller.port.js';
import { ToolPort } from './tool.port.js';

export interface CallToolInput {
  businessId: string;
  toolId: string;
  arguments: Record<string, unknown>;
  agentRunId: string;
  conversation: { id: string };
  contact: { id: string; address: string; name: string | null };
}

@Injectable()
export class CallTool {
  private readonly logger = new Logger(CallTool.name);

  constructor(
    private readonly tools: ToolPort,
    private readonly findCredential: FindCredential,
    private readonly caller: ToolCaller,
    private readonly toolCalls: ToolCallPort,
  ) {}

  /** Returns what the model gets as the tool result: the response body or a clear error. */
  async execute(input: CallToolInput): Promise<{ content: string }> {
    const tool = await this.tools.findById(input.businessId, input.toolId);
    // Removed while the run was going: the model hears it like any other failure.
    if (!tool) return { content: JSON.stringify({ error: 'tool not found' }) };

    const startedAt = Date.now();
    const response = await this.caller.call({
      method: tool.method,
      url: tool.url,
      arguments: input.arguments,
      headers: await this.headersOf(tool),
      body: {
        tool: tool.name,
        arguments: input.arguments,
        conversation: input.conversation,
        contact: input.contact,
      },
    });
    const toolCall = ToolCall.record({
      businessId: input.businessId,
      agentRunId: input.agentRunId,
      toolId: tool.id,
      toolName: tool.name,
      arguments: input.arguments,
      outcome: outcomeOf(response),
      durationMs: Date.now() - startedAt,
    });
    await this.toolCalls.save(toolCall);

    this.logger.log('tool called', {
      businessId: input.businessId,
      toolCallId: toolCall.id,
      agentRunId: input.agentRunId,
      toolId: tool.id,
      status: toolCall.status,
      durationMs: toolCall.durationMs,
    });
    return {
      content: response.ok
        ? response.body
        : JSON.stringify({ error: response.error }),
    };
  }

  private async headersOf(tool: Tool): Promise<Record<string, string>> {
    if (!tool.credentialId) return {};
    const credential = await this.findCredential.execute({
      businessId: tool.businessId,
      credentialId: tool.credentialId,
      type: 'http_header',
    });
    if (!credential) return {};
    const { headerName } = credential.settings as { headerName: string };
    return { [headerName]: credential.secrets.headerValue ?? '' };
  }
}

function outcomeOf(response: ToolResponse): ToolCallOutcome {
  return response.ok
    ? { status: 'succeeded', response: response.body }
    : { status: 'failed', error: response.error, response: response.body };
}
