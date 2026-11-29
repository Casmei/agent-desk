import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { SecretEncryptionModule } from '../../../shared/secret-encryption/secret-encryption.module.js';
import { LlmProviderKey } from '../domain/llm-provider-key.entity.js';
import { LlmProviderKeyRepository } from './llm-provider-key.repository.js';
import { llmProviderKeys } from './llm-provider-keys.schema.js';

describe('LlmProviderKeyRepository', () => {
  let app: INestApplication;
  let repository: LlmProviderKeyRepository;
  let database: DatabaseClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, SecretEncryptionModule],
      providers: [LlmProviderKeyRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(LlmProviderKeyRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(async () => {
    await database.db.delete(llmProviderKeys);
  });

  afterAll(async () => {
    await database.db.delete(llmProviderKeys);
    await app.close();
  });

  it('stores the key encrypted and reads it back in plain text', async () => {
    await repository.save(
      LlmProviderKey.register({
        provider: 'openrouter',
        apiKey: 'sk-or-v1-secret',
      }),
    );

    const [row] = await database.db.select().from(llmProviderKeys);
    expect(row?.apiKeyEncrypted).toMatch(/^ad-v1-/);
    expect(row?.apiKeyEncrypted).not.toContain('sk-or-v1-secret');
    expect(await repository.findByProvider('openrouter')).toMatchObject({
      apiKey: 'sk-or-v1-secret',
    });
  });

  it('keeps one key per provider with the last saved value', async () => {
    const first = LlmProviderKey.register({
      provider: 'openrouter',
      apiKey: 'sk-or-v1-old',
    });
    await repository.save(first);

    await repository.save(first.replaceApiKey('sk-or-v1-new'));

    const keys = await repository.list();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatchObject({ id: first.id, apiKey: 'sk-or-v1-new' });
  });
});
