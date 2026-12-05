import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { forbiddenTerms } from '../src/modules/content-guard/infrastructure/forbidden-terms.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/forbidden-terms', () => {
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
    await app.get(DatabaseClient).db.delete(forbiddenTerms);
  });

  afterAll(async () => {
    await app.get(DatabaseClient).db.delete(forbiddenTerms);
    await app.close();
  });

  it('creates, lists and removes terms', async () => {
    const created = await asLoggedInUser(
      request(server).post('/forbidden-terms'),
    )
      .send({ term: 'promoção', reason: 'Não temos promoções no WhatsApp.' })
      .expect(201);
    await asLoggedInUser(request(server).post('/forbidden-terms'))
      .send({ term: 'frete grátis' })
      .expect(201);

    await asLoggedInUser(
      request(server).delete(`/forbidden-terms/${created.body.id}`),
    ).expect(204);
    const listed = await asLoggedInUser(
      request(server).get('/forbidden-terms'),
    ).expect(200);

    expect(listed.body).toMatchObject([{ term: 'frete grátis', reason: null }]);
  });

  it('rejects a term without a letter or a digit', async () => {
    await asLoggedInUser(request(server).post('/forbidden-terms'))
      .send({ term: '!!!' })
      .expect(400);
  });

  it('answers 404 when removing an unknown term', async () => {
    await asLoggedInUser(
      request(server).delete(
        '/forbidden-terms/0197c4e0-0000-7000-8000-000000000000',
      ),
    ).expect(404);
  });
});
