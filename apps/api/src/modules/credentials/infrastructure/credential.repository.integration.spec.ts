import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { SecretEncryptionModule } from '../../../shared/secret-encryption/secret-encryption.module.js';
import { Credential } from '../domain/credential.entity.js';
import { CredentialRepository } from './credential.repository.js';
import { credentials } from './credentials.schema.js';

describe('CredentialRepository', () => {
  let app: INestApplication;
  let repository: CredentialRepository;
  let database: DatabaseClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, SecretEncryptionModule],
      providers: [CredentialRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(CredentialRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(async () => {
    await database.db.delete(credentials);
  });

  afterAll(async () => {
    await database.db.delete(credentials);
    await app.close();
  });

  it('stores the secrets encrypted and reads them back in plain text', async () => {
    const credential = Credential.register({
      type: 'openrouter',
      name: 'OpenRouter da loja',
      settings: {},
      secrets: { apiKey: 'sk-or-v1-secret' },
    });

    await repository.save(credential);

    const [row] = await database.db.select().from(credentials);
    expect(row?.secretsEncrypted).toMatch(/^ad-v1-/);
    expect(row?.secretsEncrypted).not.toContain('sk-or-v1-secret');
    expect(await repository.findById(credential.id)).toMatchObject({
      secrets: { apiKey: 'sk-or-v1-secret' },
    });
  });
});
