import { describe, expect, it } from 'vitest';
import { LlmProviderKey } from '../domain/llm-provider-key.entity.js';
import type { LlmProviderKeyPort } from './llm-provider-key.port.js';
import { SaveLlmProviderKey } from './save-llm-provider-key.use-case.js';

function saveWith(stored: LlmProviderKey | null) {
  const saved: LlmProviderKey[] = [];
  const keys: LlmProviderKeyPort = {
    findByProvider: async () => stored,
    list: async () => [],
    save: async (key) => {
      saved.push(key);
    },
  };
  return { save: new SaveLlmProviderKey(keys), saved };
}

describe('SaveLlmProviderKey', () => {
  it('registers the key of a provider without returning it', async () => {
    const { save, saved } = saveWith(null);

    const output = await save.execute({
      provider: 'openrouter',
      apiKey: 'sk-or-v1-secret',
    });

    expect(saved[0]).toMatchObject({
      provider: 'openrouter',
      apiKey: 'sk-or-v1-secret',
    });
    expect(output).toEqual({
      provider: 'openrouter',
      updatedAt: saved[0]?.updatedAt,
    });
  });

  it('replaces the key already stored for the provider', async () => {
    const stored = LlmProviderKey.register({
      provider: 'openrouter',
      apiKey: 'sk-or-v1-old',
    });
    const { save, saved } = saveWith(stored);

    await save.execute({ provider: 'openrouter', apiKey: 'sk-or-v1-new' });

    expect(saved[0]).toMatchObject({
      id: stored.id,
      apiKey: 'sk-or-v1-new',
      createdAt: stored.createdAt,
    });
  });
});
