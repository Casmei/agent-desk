import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { skills } from '../src/modules/agent/infrastructure/skills.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

const exchanges = {
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
};

describe('/skills', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;

  const asLoggedInUser = (test: request.Test) =>
    test.set('cookie', session.cookie);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(async () => {
    await app.get(DatabaseClient).db.delete(skills);
  });

  afterAll(async () => {
    await app.get(DatabaseClient).db.delete(skills);
    await app.close();
  });

  it('creates, updates, lists and removes a skill', async () => {
    const created = await asLoggedInUser(request(server).post('/skills'))
      .send(exchanges)
      .expect(201);
    await asLoggedInUser(request(server).patch(`/skills/${created.body.id}`))
      .send({ name: 'Trocas e devoluções' })
      .expect(200);
    const listed = await asLoggedInUser(request(server).get('/skills')).expect(
      200,
    );
    await asLoggedInUser(
      request(server).delete(`/skills/${created.body.id}`),
    ).expect(204);
    const afterRemoval = await asLoggedInUser(
      request(server).get('/skills'),
    ).expect(200);

    expect(listed.body).toMatchObject([
      { id: created.body.id, ...exchanges, name: 'Trocas e devoluções' },
    ]);
    expect(afterRemoval.body).toEqual([]);
  });

  it('answers 409 for a name already in use', async () => {
    await asLoggedInUser(request(server).post('/skills'))
      .send(exchanges)
      .expect(201);

    await asLoggedInUser(request(server).post('/skills'))
      .send(exchanges)
      .expect(409);
  });

  it('answers 404 for an unknown skill', async () => {
    await asLoggedInUser(
      request(server).delete('/skills/0197c4e0-0000-7000-8000-000000000000'),
    ).expect(404);
  });
});
