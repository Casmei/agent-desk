import type { Server } from 'node:http';
import type { INestApplication, LoggerService } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { tools } from '../src/modules/tools/infrastructure/tools.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

const headerValue = 'stock-secret-123';
const stock = {
  name: 'consultar_estoque',
  description: 'Consulta o estoque de um produto pelo SKU.',
  parameters: {
    type: 'object',
    properties: { sku: { type: 'string' } },
    required: ['sku'],
  },
  method: 'GET',
  url: 'https://erp.loja.com/estoque/{sku}',
};

class CapturingLogger implements LoggerService {
  readonly entries: string[] = [];
  log = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  warn = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
  error = (...args: unknown[]) => this.entries.push(JSON.stringify(args));
}

describe('/tools', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  const logger = new CapturingLogger();

  const asLoggedInUser = (test: request.Test) =>
    test.set('cookie', session.cookie);

  async function createHeaderCredential(): Promise<string> {
    const response = await asLoggedInUser(
      request(server).post('/credentials/http-header'),
    )
      .send({ name: 'ERP da loja', headerName: 'x-api-key', headerValue })
      .expect(201);
    return response.body.id;
  }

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

  // Credentials are left behind: other files point connections and agents to them.
  beforeEach(async () => {
    await app.get(DatabaseClient).db.delete(tools);
  });

  afterAll(async () => {
    await app.get(DatabaseClient).db.delete(tools);
    await app.close();
  });

  it('creates a tool with a header credential without returning or logging the header value', async () => {
    const credentialId = await createHeaderCredential();

    const created = await asLoggedInUser(request(server).post('/tools'))
      .send({ ...stock, credentialId })
      .expect(201);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      ...stock,
      credentialId,
    });
    expect(created.text).not.toContain(headerValue);
    const logs = logger.entries.join('\n');
    expect(logs).toContain('tool created');
    expect(logs).not.toContain(headerValue);
  });

  it('lists the tools', async () => {
    const created = await asLoggedInUser(request(server).post('/tools'))
      .send(stock)
      .expect(201);

    const listed = await asLoggedInUser(request(server).get('/tools')).expect(
      200,
    );

    expect(listed.body).toEqual([
      expect.objectContaining({ id: created.body.id, credentialId: null }),
    ]);
  });

  it('rejects a name outside the function name pattern', async () => {
    await asLoggedInUser(request(server).post('/tools'))
      .send({ ...stock, name: 'consultar estoque' })
      .expect(400);
  });

  it('rejects an unknown method', async () => {
    await asLoggedInUser(request(server).post('/tools'))
      .send({ ...stock, method: 'HEAD' })
      .expect(400);
  });

  it('answers 409 for a name already in use', async () => {
    await asLoggedInUser(request(server).post('/tools'))
      .send(stock)
      .expect(201);

    await asLoggedInUser(request(server).post('/tools'))
      .send(stock)
      .expect(409);
  });

  it('answers 404 for a credential of another type', async () => {
    const openRouter = await asLoggedInUser(
      request(server).post('/credentials/openrouter'),
    )
      .send({ name: 'OpenRouter', apiKey: 'sk-or-v1-secret' })
      .expect(201);

    await asLoggedInUser(request(server).post('/tools'))
      .send({ ...stock, credentialId: openRouter.body.id })
      .expect(404);
  });

  it('updates and removes a tool', async () => {
    const created = await asLoggedInUser(request(server).post('/tools'))
      .send(stock)
      .expect(201);

    const updated = await asLoggedInUser(
      request(server).patch(`/tools/${created.body.id}`),
    )
      .send({ method: 'POST', url: 'https://n8n.loja.com/webhook/estoque' })
      .expect(200);
    await asLoggedInUser(
      request(server).delete(`/tools/${created.body.id}`),
    ).expect(204);
    const listed = await asLoggedInUser(request(server).get('/tools')).expect(
      200,
    );

    expect(updated.body).toMatchObject({
      name: 'consultar_estoque',
      method: 'POST',
    });
    expect(listed.body).toEqual([]);
  });

  it('answers 409 when removing a credential used by a tool', async () => {
    const credentialId = await createHeaderCredential();
    await asLoggedInUser(request(server).post('/tools'))
      .send({ ...stock, credentialId })
      .expect(201);

    await asLoggedInUser(
      request(server).delete(`/credentials/${credentialId}`),
    ).expect(409);
  });
});
