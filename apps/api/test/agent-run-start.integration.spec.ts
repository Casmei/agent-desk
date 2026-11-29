import type { Server } from 'node:http';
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
import { env } from '../src/shared/config/env.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';

// Takes a moment to answer, like a real model, so a second close finds the run still running.
const llmCalls: LlmCompletionInput[] = [];
let whileThinking: () => Promise<unknown> = async () => {};
const llm: LlmProvider = {
  credentialType: 'openrouter',
  complete: async (input) => {
    llmCalls.push(input);
    await whileThinking();
    await new Promise((resolve) => setTimeout(resolve, 200));
    return { text: 'Temos sim! Qual tamanho?' };
  },
};

describe('agent run started by the debounce window', () => {
  let app: INestApplication;
  let server: Server;
  let debounceQueue: Queue;
  let deliveryQueue: Queue;
  let webhookUrl: string;
  let webhookToken: string;
  let connectionId: string;

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(agentRuns);
    await db.delete(messages);
    await db.delete(conversationOwners);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(sendingGuardSettings);
    await db.delete(channelConnections);
    await db.delete(agents);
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
    debounceQueue = app.get(getQueueToken(DEBOUNCE_WINDOW_QUEUE));
    deliveryQueue = app.get(getQueueToken(MESSAGE_DELIVERY_QUEUE));
  });

  beforeEach(async () => {
    llmCalls.length = 0;
    whileThinking = async () => {};
    await clearTables();
    await debounceQueue.obliterate({ force: true });
    await deliveryQueue.obliterate({ force: true });
    const openRouter = await request(server)
      .post('/credentials/openrouter')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'OpenRouter da loja', apiKey: 'sk-or-v1-secret' })
      .expect(201);
    await request(server)
      .post('/agents')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
        credentialId: openRouter.body.id,
      })
      .expect(201);
    const credential = await request(server)
      .post('/credentials/evolution')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({
        name: 'Evolution da loja',
        baseUrl: 'http://localhost:8080',
        apiKey: 'evo-api-key-123',
      })
      .expect(201);
    const connection = await request(server)
      .post('/channel-connections/evolution')
      .set('x-admin-token', env.ADMIN_TOKEN)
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
    return app
      .get(CloseDebounceWindow)
      .execute({ conversationId: conversation?.id ?? '' });
  }

  it('turns three messages of the same window into one agent run that replies to the three', async () => {
    await sendContactText('MSG1', 'Oi', 0);
    await sendContactText('MSG2', 'Vocês têm a camiseta azul?', 2);
    await sendContactText('MSG3', 'Tamanho M', 4);

    const closed = await closeTheWindow();

    expect(closed).toMatchObject({
      outcome: 'agent_run_started',
      executed: { outcome: 'replied', text: 'Temos sim! Qual tamanho?' },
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
      .set('x-admin-token', env.ADMIN_TOKEN)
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
});
