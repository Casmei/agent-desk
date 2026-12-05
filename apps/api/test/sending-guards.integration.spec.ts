import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import { sendingGuardSettings } from '../src/modules/sending-guards/infrastructure/sending-guard-settings.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/channel-connections/:channelConnectionId/sending-guards', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(sendingGuardSettings);
    await db.delete(channelConnections);
    await db.delete(credentials);
  }

  async function aChannelConnectionId(): Promise<string> {
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const created = await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    return created.body.id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(clearTables);

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('reads back the settings after an update', async () => {
    const id = await aChannelConnectionId();

    await request(server)
      .patch(`/channel-connections/${id}/sending-guards`)
      .set('cookie', session.cookie)
      .send({ automaticSendingPaused: true, timeZone: 'America/Manaus' })
      .expect(200);
    const response = await request(server)
      .get(`/channel-connections/${id}/sending-guards`)
      .set('cookie', session.cookie)
      .expect(200);

    expect(response.body).toEqual({
      channelConnectionId: id,
      automaticSendingPaused: true,
      dailyLimit: 200,
      timeZone: 'America/Manaus',
      sentToday: 0,
    });
  });

  it('rejects an unknown time zone', async () => {
    const id = await aChannelConnectionId();

    await request(server)
      .patch(`/channel-connections/${id}/sending-guards`)
      .set('cookie', session.cookie)
      .send({ timeZone: 'Mars/Olympus' })
      .expect(400);
  });

  it('answers 404 when updating an unknown connection', async () => {
    await request(server)
      .patch(
        '/channel-connections/0197c4e0-0000-7000-8000-000000000000/sending-guards',
      )
      .set('cookie', session.cookie)
      .send({ dailyLimit: 50 })
      .expect(404);
  });
});
