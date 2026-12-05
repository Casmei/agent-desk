import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { getQueueToken } from '@nestjs/bullmq';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { CloseDebounceWindow } from '../src/modules/agent/application/close-debounce-window.use-case.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../src/modules/agent/application/debounce-window.port.js';
import { MESSAGE_DELIVERY_QUEUE } from '../src/modules/conversations/application/message-delivery.port.js';
import {
  type LlmCompletion,
  type LlmCompletionInput,
  LlmProvider,
} from '../src/modules/agent/application/llm-provider.port.js';
import { agentRuns } from '../src/modules/agent/infrastructure/agent-runs.schema.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import {
  contactText,
  ownMessage,
} from '../src/modules/channels/infrastructure/evolution/evolution-webhook.fixtures.js';
import { channelConnections } from '../src/modules/channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../src/modules/credentials/infrastructure/credentials.schema.js';
import {
  contacts,
  conversationOwners,
  conversations,
  messages,
} from '../src/modules/conversations/infrastructure/conversations.schema.js';
import { sendingGuardSettings } from '../src/modules/sending-guards/infrastructure/sending-guard-settings.schema.js';
import { toolCalls } from '../src/modules/tools/infrastructure/tool-calls.schema.js';
import { forbiddenTerms } from '../src/modules/content-guard/infrastructure/forbidden-terms.schema.js';
import { usages } from '../src/modules/usage/infrastructure/usages.schema.js';
import { tools } from '../src/modules/tools/infrastructure/tools.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

// The model answers in the structured format of the reply (ADR 0030).
const reply = JSON.stringify({
  parts: [{ type: 'text', text: 'Temos sim! Qual tamanho?' }],
});

// Takes a moment to answer, like a real model, so a second close finds the run still running.
const llmCalls: LlmCompletionInput[] = [];
let whileThinking: () => Promise<unknown> = async () => {};
// Answers given before the default one, in order (a test that wants a tool call puts it here).
let nextAnswers: Omit<LlmCompletion, 'usage'>[] = [];
const llm: LlmProvider = {
  credentialType: 'openrouter',
  complete: async (input) => {
    llmCalls.push(input);
    await whileThinking();
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      ...(nextAnswers.shift() ?? { text: reply, toolCalls: [] }),
      usage: {
        model: 'openai/gpt-4o-mini-2024-07-18',
        promptTokens: 194,
        completionTokens: 12,
        costMicroUsd: 123,
      },
    };
  },
};

describe('agent run started by the debounce window', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let debounceQueue: Queue;
  let deliveryQueue: Queue;
  let webhookUrl: string;
  let webhookToken: string;
  let connectionId: string;
  let agentId: string;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(usages);
    await db.delete(agentRuns);
    await db.delete(forbiddenTerms);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(sendingGuardSettings);
    await db.delete(channelConnections);
    await db.delete(agents);
    await db.delete(tools);
    await db.delete(credentials);
  }

  function sendContactText(externalId: string, text: string, seconds: number) {
    const payload = structuredClone(contactText) as typeof contactText;
    payload.data.key.id = externalId;
    payload.data.message = { conversation: text };
    payload.data.messageTimestamp = 1795800000 + seconds;
    return request(server)
      .post(webhookUrl)
      .set('x-webhook-token', webhookToken)
      .send(payload)
      .expect(200);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LlmProvider)
      .useValue(llm)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
    debounceQueue = app.get(getQueueToken(DEBOUNCE_WINDOW_QUEUE));
    deliveryQueue = app.get(getQueueToken(MESSAGE_DELIVERY_QUEUE));
  });

  beforeEach(async () => {
    llmCalls.length = 0;
    whileThinking = async () => {};
    nextAnswers = [];
    await clearTables();
    await debounceQueue.obliterate({ force: true });
    await deliveryQueue.obliterate({ force: true });
    const openRouter = await request(server)
      .post('/credentials/openrouter')
      .set('cookie', session.cookie)
      .send({ name: 'OpenRouter da loja', apiKey: 'sk-or-v1-secret' })
      .expect(201);
    const agent = await request(server)
      .post('/agents')
      .set('cookie', session.cookie)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
        credentialId: openRouter.body.id,
      })
      .expect(201);
    agentId = agent.body.id;
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('cookie', session.cookie)
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const connection = await request(server)
      .post('/channel-connections/evolution')
      .set('cookie', session.cookie)
      .send({ credentialId: credential.body.id, instanceName: 'store' })
      .expect(201);
    connectionId = connection.body.id;
    webhookUrl = `/webhooks/evolution/${connection.body.id}`;
    webhookToken = connection.body.webhookToken;
  });

  afterAll(async () => {
    await debounceQueue.obliterate({ force: true });
    await deliveryQueue.obliterate({ force: true });
    await clearTables();
    await app.close();
  });

  async function closeTheWindow() {
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    // The test closes the window itself instead of waiting the 8 s of the queue.
    return app.get(CloseDebounceWindow).execute({
      businessId: session.businessId,
      conversationId: conversation?.id ?? '',
    });
  }

  it('turns three messages of the same window into one agent run that replies to the three', async () => {
    await sendContactText('MSG1', 'Oi', 0);
    await sendContactText('MSG2', 'Vocês têm a camiseta azul?', 2);
    await sendContactText('MSG3', 'Tamanho M', 4);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      outcome: 'agent_run_started',
      executed: {
        outcome: 'replied',
        parts: [{ type: 'text', text: 'Temos sim! Qual tamanho?' }],
      },
    });
    expect(llmCalls[0]?.messages.slice(1)).toEqual([
      { role: 'user', content: 'Oi' },
      { role: 'user', content: 'Vocês têm a camiseta azul?' },
      { role: 'user', content: 'Tamanho M' },
    ]);
    expect('messageIds' in closed && closed.messageIds).toHaveLength(3);
    expect(
      await app.get(DatabaseClient).db.select().from(agentRuns),
    ).toMatchObject([{ status: 'completed' }]);
    const [reply] = await app
      .get(DatabaseClient)
      .db.select()
      .from(messages)
      .where(eq(messages.author, 'agent'));
    expect(reply).toMatchObject({
      direction: 'outbound',
      content: 'Temos sim! Qual tamanho?',
    });
    // The channel consumer may already be working on the job, so look at every state.
    const jobs = await deliveryQueue.getJobs([
      'waiting',
      'active',
      'delayed',
      'failed',
      'completed',
    ]);
    expect(jobs.map((job) => job.data)).toContainEqual({
      businessId: session.businessId,
      messageId: reply?.id,
    });
  });

  it('starts a single agent run when two windows close at the same time', async () => {
    await sendContactText('MSG1', 'Oi', 0);

    const outcomes = await Promise.all([closeTheWindow(), closeTheWindow()]);

    // The other close finds either the running run or a batch already taken.
    expect(
      outcomes.filter((closed) => closed.outcome === 'agent_run_started'),
    ).toHaveLength(1);
    expect(
      await app.get(DatabaseClient).db.select().from(agentRuns),
    ).toHaveLength(1);
  });

  it('discards the run and reopens the window when the contact writes while the model thinks', async () => {
    await sendContactText('MSG1', 'Tem camiseta azul?', 0);
    whileThinking = () => sendContactText('MSG2', 'Na verdade, a verde', 5);
    await debounceQueue.obliterate({ force: true });

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      outcome: 'agent_run_started',
      executed: { outcome: 'discarded', reason: 'superseded_by_new_message' },
    });
    const { db } = app.get(DatabaseClient);
    expect(await db.select().from(agentRuns)).toMatchObject([
      { status: 'discarded', discardReason: 'superseded_by_new_message' },
    ]);
    expect(
      await db.select().from(messages).where(eq(messages.author, 'agent')),
    ).toEqual([]);
    expect(await debounceQueue.getJobs(['delayed'])).toHaveLength(1);
  });

  it('sends nothing while the automatic sending of the connection is paused', async () => {
    await request(server)
      .patch(`/channel-connections/${connectionId}/sending-guards`)
      .set('cookie', session.cookie)
      .send({ automaticSendingPaused: true })
      .expect(200);
    await sendContactText('MSG1', 'Oi', 0);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      executed: { outcome: 'discarded', reason: 'sending_paused' },
    });
    const { db } = app.get(DatabaseClient);
    expect(
      await db.select().from(messages).where(eq(messages.author, 'agent')),
    ).toEqual([]);
  });

  it('records the model, the tokens and the cost of the call to the model', async () => {
    await sendContactText('MSG1', 'Oi', 0);

    await closeTheWindow();

    const { db } = app.get(DatabaseClient);
    const [run] = await db.select().from(agentRuns);
    expect(await db.select().from(usages)).toMatchObject([
      {
        agentRunId: run?.id,
        agentId,
        model: 'openai/gpt-4o-mini-2024-07-18',
        promptTokens: 194,
        completionTokens: 12,
        costMicroUsd: 123,
      },
    ]);
  });

  it('hands the conversation over without replying once the conversation reached its spending limit', async () => {
    await request(server)
      .patch(`/agents/${agentId}`)
      .set('cookie', session.cookie)
      .send({ spendingLimitPerConversationMicroUsd: 100 })
      .expect(200);
    await sendContactText('MSG1', 'Oi', 0);
    await closeTheWindow();
    await sendContactText('MSG2', 'Tem camiseta azul?', 30);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      executed: { outcome: 'discarded', reason: 'spending_limit_reached' },
    });
    expect(llmCalls).toHaveLength(1);
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    const ownerships = await request(server)
      .get(`/conversations/${conversation?.id}/ownerships`)
      .set('cookie', session.cookie)
      .expect(200);
    expect(ownerships.body.at(-1)).toMatchObject({
      owner: { type: 'human' },
      reason: 'spending_limit_reached',
    });
  });

  it('hands the conversation over without replying when the rewrite still has a forbidden term', async () => {
    await request(server)
      .post('/forbidden-terms')
      .set('cookie', session.cookie)
      .send({ term: 'qual tamanho' })
      .expect(201);
    await sendContactText('MSG1', 'Tem camiseta azul?', 0);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      executed: { outcome: 'discarded', reason: 'message_blocked' },
    });
    expect(llmCalls).toHaveLength(2);
    const { db } = app.get(DatabaseClient);
    expect(
      await db.select().from(messages).where(eq(messages.author, 'agent')),
    ).toEqual([]);
    const [conversation] = await db.select().from(conversations);
    const ownerships = await request(server)
      .get(`/conversations/${conversation?.id}/ownerships`)
      .set('cookie', session.cookie)
      .expect(200);
    expect(ownerships.body.at(-1)).toMatchObject({
      owner: { type: 'human' },
      reason: 'message_blocked',
    });
  });

  it('hands the conversation over to the human when the agent calls handoff_to_human', async () => {
    nextAnswers = [
      {
        text: '',
        toolCalls: [
          {
            id: 'call-1',
            name: 'handoff_to_human',
            arguments: {
              reason: 'agent_cannot_help',
              summary: 'Pergunta sobre nota fiscal de uma compra antiga.',
            },
          },
        ],
      },
    ];
    await sendContactText('MSG1', 'Preciso da segunda via da nota', 0);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      executed: { outcome: 'discarded', reason: 'handoff_requested' },
    });
    const [conversation] = await app
      .get(DatabaseClient)
      .db.select()
      .from(conversations);
    const ownerships = await request(server)
      .get(`/conversations/${conversation?.id}/ownerships`)
      .set('cookie', session.cookie)
      .expect(200);
    expect(ownerships.body.at(-1)).toMatchObject({
      owner: { type: 'human' },
      reason: 'agent_cannot_help',
      summary: 'Pergunta sobre nota fiscal de uma compra antiga.',
    });
    const { db } = app.get(DatabaseClient);
    expect(
      await db.select().from(messages).where(eq(messages.author, 'agent')),
    ).toEqual([]);
  });

  describe('with a human in charge, the agent stays silent (REQ-CV-06)', () => {
    function sendOwnMessage() {
      return request(server)
        .post(webhookUrl)
        .set('x-webhook-token', webhookToken)
        .send(ownMessage)
        .expect(200);
    }

    async function agentActivity() {
      const { db } = app.get(DatabaseClient);
      return {
        runs: await db.select().from(agentRuns),
        agentMessages: await db
          .select()
          .from(messages)
          .where(eq(messages.author, 'agent')),
        llmCalls: llmCalls.length,
      };
    }

    it('records the contact message and opens no window, runs nothing and sends nothing', async () => {
      await sendContactText('MSG1', 'Oi', 0);
      await sendOwnMessage();
      await debounceQueue.obliterate({ force: true });

      await sendContactText('MSG2', 'Ainda tem a camiseta azul?', 60);

      const { db } = app.get(DatabaseClient);
      expect(
        await db.select().from(messages).where(eq(messages.author, 'contact')),
      ).toHaveLength(2);
      expect(await debounceQueue.getJobs(['delayed'])).toEqual([]);
      expect(await agentActivity()).toEqual({
        runs: [],
        agentMessages: [],
        llmCalls: 0,
      });
    });

    it('starts no run when the human takes over while the window is open', async () => {
      await sendContactText('MSG1', 'Oi', 0);
      await sendOwnMessage();

      const closed = await closeTheWindow();

      expect(closed).toEqual({ outcome: 'owner_is_human' });
      expect(await agentActivity()).toEqual({
        runs: [],
        agentMessages: [],
        llmCalls: 0,
      });
    });

    it('discards the run and sends nothing when the human takes over while the model thinks', async () => {
      await sendContactText('MSG1', 'Tem camiseta azul?', 0);
      whileThinking = sendOwnMessage;

      const closed = await closeTheWindow();

      expect(closed).toMatchObject({
        executed: { outcome: 'discarded', reason: 'human_takeover' },
      });
      const { runs, agentMessages } = await agentActivity();
      expect(runs).toMatchObject([
        { status: 'discarded', discardReason: 'human_takeover' },
      ]);
      expect(agentMessages).toEqual([]);
    });
  });

  describe('with a webhook tool', () => {
    let toolServer: Server;
    let toolUrl: string;
    const received: { headers: IncomingHttpHeaders; body: unknown }[] = [];

    beforeAll(async () => {
      toolServer = createServer(async (req, res) => {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        received.push({ headers: req.headers, body: JSON.parse(raw) });
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end('{"quantidade":3}');
      });
      await new Promise<void>((resolve) =>
        toolServer.listen(0, '127.0.0.1', resolve),
      );
      toolUrl = `http://127.0.0.1:${(toolServer.address() as AddressInfo).port}`;
    });

    afterAll(async () => {
      await new Promise((resolve) => toolServer.close(resolve));
    });

    it('calls the tool the model asks for with the contract and records the ToolCall', async () => {
      received.length = 0;
      const credential = await request(server)
        .post('/credentials/http-header')
        .set('cookie', session.cookie)
        .send({ name: 'ERP', headerName: 'x-api-key', headerValue: 'erp-123' })
        .expect(201);
      const tool = await request(server)
        .post('/tools')
        .set('cookie', session.cookie)
        .send({
          name: 'consultar_estoque',
          description: 'Consulta o estoque de um produto pelo SKU.',
          parameters: {
            type: 'object',
            properties: { sku: { type: 'string' } },
          },
          method: 'POST',
          url: `${toolUrl}/webhook/estoque`,
          credentialId: credential.body.id,
        })
        .expect(201);
      await request(server)
        .put(`/agents/${agentId}/tools/${tool.body.id}`)
        .set('cookie', session.cookie)
        .expect(204);
      nextAnswers = [
        {
          text: '',
          toolCalls: [
            {
              id: 'call-1',
              name: 'consultar_estoque',
              arguments: { sku: 'CAM-AZUL' },
            },
          ],
        },
      ];
      await sendContactText('MSG1', 'Tem camiseta azul?', 0);

      const closed = await closeTheWindow();

      expect(closed).toMatchObject({
        executed: {
          outcome: 'replied',
          parts: [{ type: 'text', text: 'Temos sim! Qual tamanho?' }],
        },
      });
      const [conversation] = await app
        .get(DatabaseClient)
        .db.select()
        .from(conversations);
      expect(received).toEqual([
        {
          headers: expect.objectContaining({ 'x-api-key': 'erp-123' }),
          body: {
            tool: 'consultar_estoque',
            arguments: { sku: 'CAM-AZUL' },
            conversation: { id: conversation?.id },
            contact: {
              id: conversation?.contactId,
              address: '100000000000001@lid',
              name: 'Contato Teste',
            },
          },
        },
      ]);
      expect(llmCalls[1]?.messages.at(-1)).toEqual({
        role: 'tool',
        toolCallId: 'call-1',
        content: '{"quantidade":3}',
      });
      expect(
        await app.get(DatabaseClient).db.select().from(toolCalls),
      ).toMatchObject([
        {
          toolName: 'consultar_estoque',
          arguments: { sku: 'CAM-AZUL' },
          status: 'succeeded',
          response: '{"quantidade":3}',
          error: null,
        },
      ]);
    });
  });
});
