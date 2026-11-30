import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { agentRuns } from '../../agent/infrastructure/agent-runs.schema.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import {
  contacts,
  conversations,
} from '../../conversations/infrastructure/conversations.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import { ToolCall } from '../domain/tool-call.entity.js';
import { ToolCallRepository } from './tool-call.repository.js';
import { toolCalls } from './tool-calls.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const credentialId = '00000000-0000-7000-8000-0000000000f1';
const channelConnectionId = '00000000-0000-7000-8000-0000000000f2';
const contactId = '00000000-0000-7000-8000-0000000000f3';
const conversationId = '00000000-0000-7000-8000-0000000000f4';
const agentId = '00000000-0000-7000-8000-0000000000f5';
const agentRunId = '00000000-0000-7000-8000-0000000000f6';

describe('ToolCallRepository', () => {
  let app: INestApplication;
  let repository: ToolCallRepository;
  let database: DatabaseClient;

  async function clearTables() {
    const { db } = database;
    await db.delete(toolCalls);
    await db.delete(agentRuns);
    await db.delete(conversations);
    await db.delete(contacts);
    await db.delete(channelConnections);
    await db.delete(agents);
    await db.delete(credentials);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ToolCallRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ToolCallRepository);
    database = app.get(DatabaseClient);
    await database.db
      .insert(businesses)
      .values({
        id: businessId,
        name: 'Loja',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });

  beforeEach(async () => {
    await clearTables();
    const now = new Date();
    const dates = { createdAt: now, updatedAt: now };
    const { db } = database;
    await db.insert(credentials).values({
      businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      ...dates,
    });
    await db.insert(channelConnections).values({
      businessId,
      id: channelConnectionId,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      ...dates,
    });
    await db.insert(contacts).values({
      businessId,
      id: contactId,
      channelConnectionId,
      address: '100000000000001@lid',
      channelDetails: { channel: 'whatsapp' },
      ...dates,
    });
    await db.insert(conversations).values({
      businessId,
      id: conversationId,
      channelConnectionId,
      contactId,
      lastMessageAt: dates.createdAt,
      ...dates,
    });
    await db.insert(agents).values({
      businessId,
      id: agentId,
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
      historyMessageCount: 20,
      maxIterations: 5,
      maxInterruptions: 3,
      takesNewConversations: true,
      credentialId: null,
      ...dates,
    });
    await db.insert(agentRuns).values({
      businessId,
      id: agentRunId,
      conversationId,
      agentId,
      status: 'running',
      batchUntil: now,
      startedAt: now,
      finishedAt: null,
      discardReason: null,
      ...dates,
    });
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('records a failed call with its error and duration', async () => {
    const toolCall = ToolCall.record({
      businessId,
      agentRunId,
      toolId: null,
      toolName: 'consultar_estoque',
      arguments: { sku: 'CAM-AZUL-M' },
      outcome: { status: 'failed', error: 'HTTP 503', response: '{"down":1}' },
      durationMs: 42,
    });

    await repository.save(toolCall);

    const [row] = await database.db.select().from(toolCalls);
    expect(row).toMatchObject({
      agentRunId,
      toolName: 'consultar_estoque',
      arguments: { sku: 'CAM-AZUL-M' },
      status: 'failed',
      response: '{"down":1}',
      error: 'HTTP 503',
      durationMs: 42,
    });
  });

  it('lists the tool calls of the given agent runs in call order', async () => {
    const otherRunId = '00000000-0000-7000-8000-0000000000f7';
    const now = new Date();
    await database.db.insert(agentRuns).values({
      businessId,
      id: otherRunId,
      conversationId,
      agentId,
      status: 'completed',
      batchUntil: now,
      startedAt: now,
      finishedAt: now,
      discardReason: null,
      createdAt: now,
      updatedAt: now,
    });
    const callAt = (runId: string, toolName: string, at: number) =>
      new ToolCall({
        ...ToolCall.record({
          businessId,
          agentRunId: runId,
          toolId: null,
          toolName,
          arguments: {},
          outcome: { status: 'succeeded', response: '{}' },
          durationMs: 1,
        }),
        createdAt: new Date(at),
      });
    await repository.save(callAt(agentRunId, 'second', 2000));
    await repository.save(callAt(agentRunId, 'first', 1000));
    await repository.save(callAt(otherRunId, 'from_another_run', 1500));

    const listed = await repository.findByAgentRunIds(businessId, [agentRunId]);

    expect(listed.map((call) => call.toolName)).toEqual(['first', 'second']);
  });
});
