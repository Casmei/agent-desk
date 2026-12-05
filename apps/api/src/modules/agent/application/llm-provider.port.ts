import type {
  CredentialType,
  CredentialWithSecrets,
} from '../../credentials/application/find-credential.use-case.js';

/** A tool as the model sees it: the name it calls and the arguments it fills in. */
export interface LlmToolDefinition {
  name: string;
  description: string;
  /** JSON Schema of the arguments. */
  parameters: Record<string, unknown>;
}

export interface LlmToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export type LlmMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: LlmToolCall[] }
  | { role: 'tool'; toolCallId: string; content: string };

export interface LlmCompletionInput {
  credential: CredentialWithSecrets;
  model: string;
  messages: LlmMessage[];
  tools: LlmToolDefinition[];
  /** When given, the final text of the model is JSON that follows this schema. */
  replyFormat?: { name: string; schema: Record<string, unknown> };
}

/** What one call to the model spent (`Usage`). */
export interface LlmUsage {
  /** The model that answered, as the provider reports it. */
  model: string;
  promptTokens: number;
  completionTokens: number;
  costMicroUsd: number;
}

export interface LlmCompletion {
  text: string;
  /** Empty when the model answered without asking for a tool. */
  toolCalls: LlmToolCall[];
  usage: LlmUsage;
}

export abstract class LlmProvider {
  /** The credential type the provider is called with. */
  abstract readonly credentialType: CredentialType;
  /** Fails with LlmProviderUnavailableError when the provider fails or refuses the call. */
  abstract complete(input: LlmCompletionInput): Promise<LlmCompletion>;
}
