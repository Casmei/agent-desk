import type { Server } from 'node:http';
import type { INestApplication, LoggerService } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import {
  type FakeEvolutionServer,
  startFakeEvolution,
} from '../src/modules/channels/infrastructure/evolution/fake-evolution-server.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

const apiKey = 'evo-api-key-123';

class CapturingLogger implements LoggerService {
  readonly entries: string[] = [];
  log = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  warn = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  error = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
}

describe('channel connections', () => {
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

  let credentialId: string;
  let evolutionConnection: { credentialId: string; instanceName: string };

  async function createCredential(baseUrl: string): Promise<string> {
    const response = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({ name: 'Evolution da loja', baseUrl, apiKey })
      .expect(201);
    return response.body.id;
  }

  beforeEach(async () => {
    const { db } = app.get(DatabaseClient);
    await db.delete(channelConnections);
    await db.delete(credentials);
    credentialId = await createCredential('http://localhost:8080');
    evolutionConnection = { credentialId, instanceName: 'store' };
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /channel-connections/evolution', () => {
    it('rejects a request without the access token cookie', async () => {
      await request(server)
        .post('/channel-connections/evolution')
        .send(evolutionConnection)
        .expect(401);
    });

    it('registers an Evolution connection pointing to the credential', async () => {
      const response = await request(server)
        .post('/channel-connections/evolution')
        .set('cookie', session.cookie)
        .send(evolutionConnection)
        .expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(String),
        channel: 'whatsapp',
        connector: 'evolution',
        credentialId,
        connectorSettings: { instanceName: 'store' },
      });
      expect(response.body.webhookToken).toMatch(/^ad-wh-[0-9a-f]{64}$/);
      expect(response.text).not.toContain(apiKey);
      expect(logger.entries.join('\n')).toContain(
        'channel connection registered',
      );
    });

    it('rejects an invalid body', async () => {
      await request(server)
        .post('/channel-connections/evolution')
        .set('cookie', session.cookie)
        .send({ ...evolutionConnection, credentialId: 'not-a-uuid' })
        .expect(400);
    });

    it('answers 404 for an unknown credential', async () => {
      await request(server)
        .post('/channel-connections/evolution')
        .set('cookie', session.cookie)
        .send({
          ...evolutionConnection,
          credentialId: '0197c4e0-0000-7000-8000-000000000000',
        })
        .expect(404);
    });
  });

  describe('GET /channel-connections', () => {
    it('rejects a list request without the access token cookie', async () => {
      await request(server).get('/channel-connections').expect(401);
    });

    it('lists a registered connection without the webhook token', async () => {
      const created = await request(server)
        .post('/channel-connections/evolution')
        .set('cookie', session.cookie)
        .send(evolutionConnection)
        .expect(201);

      const response = await request(server)
        .get('/channel-connections')
        .set('cookie', session.cookie)
        .expect(200);

      expect(response.body).toContainEqual(
        expect.objectContaining({
          id: created.body.id,
          channel: 'whatsapp',
          connector: 'evolution',
        }),
      );
      expect(response.text).not.toContain('ad-wh-');
      expect(response.text).not.toContain('webhookTokenHash');
    });
  });

  describe('GET /channel-connections/:id/status', () => {
    let evolution: FakeEvolutionServer;

    beforeAll(async () => {
      evolution = await startFakeEvolution();
    });

    afterAll(async () => {
      await evolution.close();
    });

    async function registerTo(baseUrl: string): Promise<string> {
      const response = await request(server)
        .post('/channel-connections/evolution')
        .set('cookie', session.cookie)
        .send({
          ...evolutionConnection,
          credentialId: await createCredential(baseUrl),
        })
        .expect(201);
      return response.body.id;
    }

    it('returns the status reported by the provider', async () => {
      evolution.respond('/instance/connectionState/store', 200, {
        instance: { instanceName: 'store', state: 'open' },
      });
      const id = await registerTo(evolution.baseUrl);

      const response = await request(server)
        .get(`/channel-connections/${id}/status`)
        .set('cookie', session.cookie)
        .expect(200);

      expect(response.body).toEqual({ status: 'connected' });
    });

    it('answers 404 for an unknown connection', async () => {
      await request(server)
        .get('/channel-connections/0197c4e0-0000-7000-8000-000000000000/status')
        .set('cookie', session.cookie)
        .expect(404);
    });

    it('answers 502 when the provider is unreachable', async () => {
      const id = await registerTo('http://127.0.0.1:1');

      const response = await request(server)
        .get(`/channel-connections/${id}/status`)
        .set('cookie', session.cookie)
        .expect(502);

      expect(response.body.message).toBe('Channel provider unavailable');
    });
  });
});
