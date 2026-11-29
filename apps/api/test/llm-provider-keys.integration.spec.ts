import type { Server } from 'node:http';
import type { INestApplication, LoggerService } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { llmProviderKeys } from '../src/modules/agent/infrastructure/llm-provider-keys.schema.js';
import { env } from '../src/shared/config/env.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';

const apiKey = 'sk-or-v1-secret-123';

class CapturingLogger implements LoggerService {
  readonly entries: string[] = [];
  log = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  warn = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  error = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
}

describe('/llm-provider-keys', () => {
  let app: INestApplication;
  let server: Server;
  const logger = new CapturingLogger();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useLogger(logger);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  beforeEach(async () => {
    await app.get(DatabaseClient).db.delete(llmProviderKeys);
  });

  afterAll(async () => {
    await app.get(DatabaseClient).db.delete(llmProviderKeys);
    await app.close();
  });

  it('saves the OpenRouter key without returning or logging it', async () => {
    const saved = await request(server)
      .put('/llm-provider-keys/openrouter')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ apiKey })
      .expect(200);
    const listed = await request(server)
      .get('/llm-provider-keys')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .expect(200);

    expect(saved.body).toMatchObject({ provider: 'openrouter' });
    expect(listed.body).toMatchObject([{ provider: 'openrouter' }]);
    expect(saved.text + listed.text).not.toContain(apiKey);
    const logs = logger.entries.join('\n');
    expect(logs).toContain('llm provider key saved');
    expect(logs).not.toContain(apiKey);
    expect(logs).not.toContain('ad-v1-');
  });

  it('rejects an empty key', async () => {
    await request(server)
      .put('/llm-provider-keys/openrouter')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ apiKey: '' })
      .expect(400);
  });
});
