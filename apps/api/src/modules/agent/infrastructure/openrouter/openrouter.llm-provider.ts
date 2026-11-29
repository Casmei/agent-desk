import OpenAI, { OpenAIError } from 'openai';
import {
  type LlmCompletion,
  type LlmCompletionInput,
  LlmProvider,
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
        messages: input.messages,
      });
      return { text: completion.choices[0]?.message.content ?? '' };
    } catch (error) {
      if (error instanceof OpenAIError) {
        throw new LlmProviderUnavailableError({ cause: error });
      }
      throw error;
    }
  }
}
