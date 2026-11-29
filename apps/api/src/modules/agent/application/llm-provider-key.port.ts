import type { LlmProviderKey } from '../domain/llm-provider-key.entity.js';

export abstract class LlmProviderKeyPort {
  abstract findByProvider(provider: string): Promise<LlmProviderKey | null>;
  abstract list(): Promise<LlmProviderKey[]>;
  abstract save(key: LlmProviderKey): Promise<void>;
}

/** What the API shows of a key: never the key itself. */
export type LlmProviderKeyOutput = Pick<
  LlmProviderKey,
  'provider' | 'updatedAt'
>;
