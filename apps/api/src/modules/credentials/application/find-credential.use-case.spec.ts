import { describe, expect, it } from 'vitest';
import { Credential } from '../domain/credential.entity.js';
import type { CredentialPort } from './credential.port.js';
import { FindCredential } from './find-credential.use-case.js';

const evolution = Credential.register({
  type: 'evolution',
  name: 'Evolution da loja',
  settings: { baseUrl: 'http://evolution:8080' },
  secrets: { apiKey: 'evo-api-key-123' },
});

function findWith(found: Credential | null) {
  const credentials: CredentialPort = {
    list: async () => [],
    findById: async () => found,
    save: async () => {},
    remove: async () => {},
  };
  return new FindCredential(credentials);
}

describe('FindCredential', () => {
  it('returns the credential with its secrets', async () => {
    const find = findWith(evolution);

    expect(
      await find.execute({ credentialId: evolution.id, type: 'evolution' }),
    ).toEqual({
      id: evolution.id,
      type: 'evolution',
      settings: { baseUrl: 'http://evolution:8080' },
      secrets: { apiKey: 'evo-api-key-123' },
    });
  });

  it('fails when the credential has another type', async () => {
    const find = findWith(evolution);

    expect(
      await find.execute({ credentialId: evolution.id, type: 'openrouter' }),
    ).toBeNull();
  });
});
