import OpenAI, { OpenAIError } from 'openai';
import { LlmProviderKeyPort } from '../../application/llm-provider-key.port.js';
import {
  type LlmCompletion,
  type LlmCompletionInput,
  LlmProvider,
} from '../../application/llm-provider.port.js';
import { LlmProviderKeyMissingError } from '../../domain/llm-provider-key-missing.error.js';
import { LlmProviderUnavailableError } from '../../domain/llm-provider-unavailable.error.js';

const PROVIDER = 'openrouter';

export class OpenRouterLlmProvider implements LlmProvider {
  constructor(
    private readonly keys: LlmProviderKeyPort,
    private readonly baseUrl: string,
  ) {}

  async complete(input: LlmCompletionInput): Promise<LlmCompletion> {
    const key = await this.keys.findByProvider(PROVIDER);
    if (!key) throw new LlmProviderKeyMissingError(PROVIDER);

    // The key can be replaced at any time, so the client is built per call.
    const client = new OpenAI({
      apiKey: key.apiKey,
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
