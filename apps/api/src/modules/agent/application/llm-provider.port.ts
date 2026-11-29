import type {
  CredentialType,
  CredentialWithSecrets,
} from '../../credentials/application/find-credential.use-case.js';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmCompletionInput {
  credential: CredentialWithSecrets;
  model: string;
  messages: LlmMessage[];
}

export interface LlmCompletion {
  text: string;
}

export abstract class LlmProvider {
  /** The credential type the provider is called with. */
  abstract readonly credentialType: CredentialType;
  /** Fails with LlmProviderUnavailableError when the provider fails or refuses the call. */
  abstract complete(input: LlmCompletionInput): Promise<LlmCompletion>;
}
