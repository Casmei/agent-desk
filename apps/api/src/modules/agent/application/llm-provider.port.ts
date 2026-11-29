export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmCompletionInput {
  model: string;
  messages: LlmMessage[];
}

export interface LlmCompletion {
  text: string;
}

export abstract class LlmProvider {
  /**
   * Fails with LlmProviderKeyMissingError when no key is registered and with
   * LlmProviderUnavailableError when the provider fails or refuses the call.
   */
  abstract complete(input: LlmCompletionInput): Promise<LlmCompletion>;
}
