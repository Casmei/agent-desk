import OpenAI, { OpenAIError } from 'openai';
import type {
  ChatCompletionMessage,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';
import {
  type LlmCompletion,
  type LlmCompletionInput,
  type LlmMessage,
  LlmProvider,
  type LlmToolCall,
  type LlmToolDefinition,
} from '../../application/llm-provider.port.js';
import { LlmProviderUnavailableError } from '../../domain/llm-provider-unavailable.error.js';

export class OpenRouterLlmProvider implements LlmProvider {
  readonly credentialType = 'openrouter';

  constructor(private readonly baseUrl: string) {}

  async complete(input: LlmCompletionInput): Promise<LlmCompletion> {
    // The credential can be replaced at any time, so the client is built per call.
    const client = new OpenAI({
      apiKey: input.credential.secrets.apiKey,
      baseURL: this.baseUrl,
      timeout: 60_000,
      maxRetries: 1,
    });
    try {
      const completion = await client.chat.completions.create({
        model: input.model,
        messages: input.messages.map(toOpenAiMessage),
        ...(input.tools.length > 0 && { tools: input.tools.map(toOpenAiTool) }),
        ...(input.replyFormat && {
          response_format: {
            type: 'json_schema',
            json_schema: { ...input.replyFormat, strict: true },
          },
        }),
        // OpenRouter-only field: a provider that does not support the reply format or the tools would ignore them.
        provider: { require_parameters: true },
      } as ChatCompletionCreateParamsNonStreaming);
      const message = completion.choices[0]?.message;
      return {
        text: message?.content ?? '',
        toolCalls: message ? toolCallsOf(message) : [],
      };
    } catch (error) {
      if (error instanceof OpenAIError || error instanceof SyntaxError) {
        throw new LlmProviderUnavailableError({ cause: error });
      }
      throw error;
    }
  }
}

function toOpenAiTool(tool: LlmToolDefinition): ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  };
}

function toOpenAiMessage(message: LlmMessage): ChatCompletionMessageParam {
  if (message.role === 'tool') {
    return {
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: message.content,
    };
  }
  if (message.role === 'assistant' && message.toolCalls) {
    return {
      role: 'assistant',
      content: message.content,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: {
          name: call.name,
          arguments: JSON.stringify(call.arguments),
        },
      })),
    };
  }
  return { role: message.role, content: message.content };
}

// A tool call with arguments that are not JSON throws SyntaxError: the provider answered badly.
function toolCallsOf(message: ChatCompletionMessage): LlmToolCall[] {
  return (message.tool_calls ?? []).flatMap((call) =>
    call.type === 'function'
      ? [
          {
            id: call.id,
            name: call.function.name,
            arguments: JSON.parse(call.function.arguments || '{}') as Record<
              string,
              unknown
            >,
          },
        ]
      : [],
  );
}
