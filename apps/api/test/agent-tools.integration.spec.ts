import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { agentTools } from '../src/modules/agent/infrastructure/agent-tools.schema.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { tools } from '../src/modules/tools/infrastructure/tools.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/agents/:agentId/tools', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let agentId: string;
  let toolId: string;

  const asLoggedInUser = (test: request.Test) =>
    test.set('cookie', session.cookie);

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(agentTools);
    await db.delete(tools);
    await db.delete(agents);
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

  beforeEach(async () => {
    await clearTables();
    const agent = await asLoggedInUser(request(server).post('/agents'))
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
    const tool = await asLoggedInUser(request(server).post('/tools'))
      .send({
        name: 'consultar_estoque',
        description: 'Consulta o estoque de um produto pelo SKU.',
        parameters: { type: 'object', properties: { sku: { type: 'string' } } },
        method: 'GET',
        url: 'https://erp.loja.com/estoque/{sku}',
      })
      .expect(201);
    agentId = agent.body.id;
    toolId = tool.body.id;
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('associates and dissociates a tool', async () => {
    await asLoggedInUser(
      request(server).put(`/agents/${agentId}/tools/${toolId}`),
    ).expect(204);
    const associated = await asLoggedInUser(
      request(server).get(`/agents/${agentId}/tools`),
    ).expect(200);
    await asLoggedInUser(
      request(server).delete(`/agents/${agentId}/tools/${toolId}`),
    ).expect(204);
    const afterDissociation = await asLoggedInUser(
      request(server).get(`/agents/${agentId}/tools`),
    ).expect(200);

    expect(associated.body).toMatchObject([
      { id: toolId, name: 'consultar_estoque' },
    ]);
    expect(afterDissociation.body).toEqual([]);
  });

  it('answers 404 for an unknown tool', async () => {
    await asLoggedInUser(
      request(server).put(
        `/agents/${agentId}/tools/0197c4e0-0000-7000-8000-000000000000`,
      ),
    ).expect(404);
  });
});
