import type { Server } from 'node:http';
import type { INestApplication, LoggerService } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import { tools } from '../src/modules/tools/infrastructure/tools.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

const apiKey = 'evo-api-key-123';
const evolutionCredential = {
  name: 'Evolution da loja',
  baseUrl: 'http://evolution:8080',
  apiKey,
};

class CapturingLogger implements LoggerService {
  readonly entries: string[] = [];
  log = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  warn = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  error = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
}

describe('/credentials', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  const logger = new CapturingLogger();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useLogger(logger);
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(async () => {
    const { db } = app.get(DatabaseClient);
    await db.delete(channelConnections);
    await db.delete(tools);
    await db.delete(credentials);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createEvolution(): Promise<string> {
    const response = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send(evolutionCredential)
      .expect(201);
    return response.body.id;
  }

  it('rejects a request without the access token cookie', async () => {
    await request(server).get('/credentials').expect(401);
  });

  it('creates an evolution credential without returning or logging the secrets', async () => {
    const response = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send(evolutionCredential)
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      type: 'evolution',
      name: 'Evolution da loja',
      settings: { baseUrl: 'http://evolution:8080' },
    });
    expect(response.text).not.toContain(apiKey);
    expect(response.text).not.toContain('ad-v1-');
    const logs = logger.entries.join('\n');
    expect(logs).toContain('credential created');
    expect(logs).not.toContain(apiKey);
    expect(logs).not.toContain('ad-v1-');
  });

  it('creates an openrouter credential', async () => {
    const response = await request(server)
      .post('/credentials/openrouter')
      .set('cookie', session.cookie)
      .send({ name: 'OpenRouter da loja', apiKey: 'sk-or-v1-secret' })
      .expect(201);

    expect(response.body).toMatchObject({ type: 'openrouter', settings: {} });
    expect(response.text).not.toContain('sk-or-v1-secret');
  });

  it('creates an http header credential showing only the header name', async () => {
    const response = await request(server)
      .post('/credentials/http-header')
      .set('cookie', session.cookie)
      .send({
        name: 'ERP da loja',
        headerName: 'x-api-key',
        headerValue: 'stock-secret-123',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      type: 'http_header',
      settings: { headerName: 'x-api-key' },
    });
    expect(response.text).not.toContain('stock-secret-123');
  });

  it('rejects an evolution credential without a valid base URL', async () => {
    await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({ ...evolutionCredential, baseUrl: 'not-a-url' })
      .expect(400);
  });

  it('lists the credentials with settings and without secrets', async () => {
    const id = await createEvolution();

    const response = await request(server)
      .get('/credentials')
      .set('cookie', session.cookie)
      .expect(200);

    expect(response.body).toEqual([
      expect.objectContaining({
        id,
        type: 'evolution',
        settings: { baseUrl: 'http://evolution:8080' },
      }),
    ]);
    expect(response.text).not.toContain(apiKey);
    expect(response.text).not.toContain('ad-v1-');
  });

  it('replaces the settings and secrets of an evolution credential', async () => {
    const id = await createEvolution();

    const response = await request(server)
      .put(`/credentials/evolution/${id}`)
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution nova',
        baseUrl: 'http://evolution-2:8080',
        apiKey: 'evo-api-key-456',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      id,
      name: 'Evolution nova',
      settings: { baseUrl: 'http://evolution-2:8080' },
    });
    expect(response.text).not.toContain('evo-api-key-456');
  });

  it('answers 404 when replacing a credential of another type', async () => {
    const id = await createEvolution();

    await request(server)
      .put(`/credentials/openrouter/${id}`)
      .set('cookie', session.cookie)
      .send({ name: 'OpenRouter', apiKey: 'sk-or-v1-secret' })
      .expect(404);
  });

  it('removes a credential', async () => {
    const id = await createEvolution();

    await request(server)
      .delete(`/credentials/${id}`)
      .set('cookie', session.cookie)
      .expect(204);

    const listed = await request(server)
      .get('/credentials')
      .set('cookie', session.cookie)
      .expect(200);
    expect(listed.body).toEqual([]);
  });

  it('answers 409 when removing a credential in use', async () => {
    const credentialId = await createEvolution();
    await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId, instanceName: 'store' })
      .expect(201);

    await request(server)
      .delete(`/credentials/${credentialId}`)
      .set('cookie', session.cookie)
      .expect(409);
  });

  describe('between businesses', () => {
    let other: BusinessSession;

    beforeAll(async () => {
      other = await createBusinessSession(server);
    });

    it('does not list the credentials of another business', async () => {
      await createEvolution();

      const response = await request(server)
        .get('/credentials')
        .set('cookie', other.cookie)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('answers 404 when replacing a credential of another business', async () => {
      const id = await createEvolution();

      await request(server)
        .put(`/credentials/evolution/${id}`)
        .set('cookie', other.cookie)
        .send(evolutionCredential)
        .expect(404);
    });

    it('answers 404 when removing a credential of another business', async () => {
      const id = await createEvolution();

      await request(server)
        .delete(`/credentials/${id}`)
        .set('cookie', other.cookie)
        .expect(404);
    });
  });
});
