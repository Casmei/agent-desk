import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../src/modules/agent/application/debounce-window.port.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { skills } from '../src/modules/agent/infrastructure/skills.schema.js';
import { forbiddenTerms } from '../src/modules/content-guard/infrastructure/forbidden-terms.schema.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { contactText } from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import {
  contacts,
  conversationOwners,
  conversations,
  messages,
} from '../src/modules/conversations/infrastructure/conversations.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import { sendingGuardSettings } from '../src/modules/sending-guards/infrastructure/sending-guard-settings.schema.js';
import { tools } from '../src/modules/tools/infrastructure/tools.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

/** What business A registers; business B must not see nor change any of it. */
interface BusinessData {
  connectionId: string;
  conversationId: string;
  agentId: string;
  skillId: string;
  toolId: string;
  forbiddenTermId: string;
}

describe('isolation between businesses', () => {
  let app: INestApplication;
  let server: Server;
  let debounceQueue: Queue;
  let a: BusinessSession;
  let b: BusinessSession;
  let data: BusinessData;

  function as(session: BusinessSession, test: request.Test): request.Test {
    return test.set('cookie', session.cookie);
  }

  async function registerData(session: BusinessSession): Promise<BusinessData> {
    const credential = await as(
      session,
      request(server).post('/credentials/evolution'),
    )
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const connection = await as(
      session,
      request(server).post('/channel-connections/evolution'),
    )
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    await request(server)
      .post(`/webhooks/evolution/${connection.body.id}`)
      .set('x-webhook-token', connection.body.webhookToken)
      .send(contactText)
      .expect(200);
    const conversations = await as(
      session,
      request(server).get('/conversations'),
    ).expect(200);
    const agent = await as(session, request(server).post('/agents'))
      .send({
        name: 'Atendente',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
    const skill = await as(session, request(server).post('/skills'))
      .send({ name: 'Trocas', instructions: 'Trocas em até 7 dias.' })
      .expect(201);
    const tool = await as(session, request(server).post('/tools'))
      .send({
        name: 'consultar_estoque',
        description: 'Consulta o estoque de um produto pelo SKU.',
        parameters: { type: 'object', properties: {} },
        method: 'GET',
        url: 'https://erp.loja.com/estoque',
      })
      .expect(201);
    const forbiddenTerm = await as(
      session,
      request(server).post('/forbidden-terms'),
    )
      .send({ term: 'promoção' })
      .expect(201);
    return {
      forbiddenTermId: forbiddenTerm.body.id,
      connectionId: connection.body.id,
      conversationId: conversations.body.items[0].id,
      agentId: agent.body.id,
      skillId: skill.body.id,
      toolId: tool.body.id,
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    debounceQueue = app.get(getQueueToken(DEBOUNCE_WINDOW_QUEUE));
    a = await createBusinessSession(server);
    b = await createBusinessSession(server);
    data = await registerData(a);
  });

  afterAll(async () => {
    const { db } = app.get(DatabaseClient);
    // In the order of the foreign keys, so the next test file starts clean.
    for (const table of [
      messages,
      conversationOwners,
      conversations,
      contacts,
      sendingGuardSettings,
      channelConnections,
      agents,
      skills,
      tools,
      forbiddenTerms,
      credentials,
    ]) {
      await db.delete(table);
    }
    await debounceQueue.obliterate({ force: true });
    await app.close();
  });

  it('records the conversation of a webhook in the business of the connection', async () => {
    const response = await as(
      a,
      request(server).get(`/conversations/${data.conversationId}`),
    ).expect(200);

    expect(response.body.channelConnectionId).toBe(data.connectionId);
  });

  it('lists nothing of another business', async () => {
    for (const path of [
      '/channel-connections',
      '/agents',
      '/skills',
      '/tools',
      '/forbidden-terms',
    ]) {
      const response = await as(b, request(server).get(path)).expect(200);
      expect(response.body, path).toEqual([]);
    }
    const conversations = await as(
      b,
      request(server).get('/conversations'),
    ).expect(200);
    expect(conversations.body.items).toEqual([]);
  });

  it('answers 404 for the conversation of another business', async () => {
    const conversation = `/conversations/${data.conversationId}`;

    await as(b, request(server).get(conversation)).expect(404);
    await as(b, request(server).get(`${conversation}/messages`)).expect(404);
    await as(b, request(server).post(`${conversation}/messages`))
      .send({ text: 'Oi' })
      .expect(404);
    await as(b, request(server).post(`${conversation}/takeover`)).expect(404);
  });

  it('answers 404 for the connection of another business', async () => {
    await as(
      b,
      request(server).get(`/channel-connections/${data.connectionId}/status`),
    ).expect(404);
    await as(
      b,
      request(server).patch(
        `/channel-connections/${data.connectionId}/sending-guards`,
      ),
    )
      .send({ automaticSendingPaused: true })
      .expect(404);
  });

  it('answers 404 for the agent, the skills and the tools of another business', async () => {
    await as(b, request(server).patch(`/agents/${data.agentId}`))
      .send({ name: 'Outro nome' })
      .expect(404);
    await as(b, request(server).patch(`/skills/${data.skillId}`))
      .send({ name: 'Outro nome' })
      .expect(404);
    await as(b, request(server).patch(`/tools/${data.toolId}`))
      .send({ name: 'outro_nome' })
      .expect(404);
  });

  it('does not remove the forbidden term of another business', async () => {
    await as(
      b,
      request(server).delete(`/forbidden-terms/${data.forbiddenTermId}`),
    ).expect(404);
  });

  it('does not associate the skill or the tool of another business with an agent', async () => {
    const own = await registerData(b);

    await as(
      b,
      request(server).put(`/agents/${own.agentId}/skills/${data.skillId}`),
    ).expect(404);
    await as(
      b,
      request(server).put(`/agents/${own.agentId}/tools/${data.toolId}`),
    ).expect(404);
  });
});
