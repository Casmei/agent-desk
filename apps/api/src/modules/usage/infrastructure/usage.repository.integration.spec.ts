import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import {
  contacts,
  conversationOwners,
  conversations,
} from '../../conversations/infrastructure/conversations.schema.js';
import { Agent } from '../../agent/domain/agent.entity.js';
import { AgentRun } from '../../agent/domain/agent-run.entity.js';
import { AgentRepository } from '../../agent/infrastructure/agent.repository.js';
import { AgentRunRepository } from '../../agent/infrastructure/agent-run.repository.js';
import { agentRuns } from '../../agent/infrastructure/agent-runs.schema.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { Usage } from '../domain/usage.entity.js';
import { UsageRepository } from './usage.repository.js';
import { usages } from './usages.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const channelConnectionId = '00000000-0000-7000-8000-0000000000b1';
const contactId = '00000000-0000-7000-8000-0000000000b2';
const credentialId = '00000000-0000-7000-8000-0000000000b4';
const conversationId = '00000000-0000-7000-8000-0000000000b3';

describe('UsageRepository', () => {
  let app: INestApplication;
  let repository: UsageRepository;
  let run: AgentRun;
  let database: DatabaseClient;
  let agent: Agent;

  async function clearTables() {
    await database.db.delete(usages);
    await database.db.delete(agentRuns);
    await database.db.delete(conversationOwners);
    await database.db.delete(conversations);
    await database.db.delete(contacts);
    await database.db.delete(channelConnections);
    await database.db.delete(credentials);
    await database.db.delete(agents);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [UsageRepository, AgentRunRepository, AgentRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(UsageRepository);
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
    agent = Agent.create({
      businessId,
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentRepository).save(agent);
    await database.db.insert(credentials).values({
      businessId,
      id: credentialId,
      type: 'evolution',
      name: 'Evolution da loja',
      settings: {},
      secretsEncrypted: 'ad-v1-fake',
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(channelConnections).values({
      businessId,
      id: channelConnectionId,
      channel: 'whatsapp',
      connector: 'evolution',
      connectorSettings: {},
      credentialId,
      webhookTokenHash: 'fake-hash',
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(contacts).values({
      businessId,
      id: contactId,
      channelConnectionId,
      address: '100000000000001@lid',
      channelDetails: { channel: 'whatsapp' },
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(conversations).values({
      businessId,
      id: conversationId,
      channelConnectionId,
      contactId,
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    });
    run = AgentRun.start({
      businessId,
      conversationId,
      agentId: agent.id,
      batchUntil: now,
    });
    await app.get(AgentRunRepository).startIfIdle(run);
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  const aUsage = (costMicroUsd: number, createdAt = new Date()) =>
    new Usage({
      ...Usage.record({
        businessId,
        agentRunId: run.id,
        conversationId,
        agentId: agent.id,
        model: 'openai/gpt-4o-mini',
        promptTokens: 194,
        completionTokens: 12,
        costMicroUsd,
      }),
      createdAt,
    });

  it('records the model, the tokens and the cost of a call', async () => {
    const usage = aUsage(123);

    await repository.record(usage);

    expect(await database.db.select().from(usages)).toMatchObject([
      {
        id: usage.id,
        agentRunId: run.id,
        conversationId,
        agentId: agent.id,
        model: 'openai/gpt-4o-mini',
        promptTokens: 194,
        completionTokens: 12,
        costMicroUsd: 123,
      },
    ]);
  });

  it('sums the cost of the conversation', async () => {
    await repository.record(aUsage(100));
    await repository.record(aUsage(250));

    expect(
      await repository.costOfConversation(businessId, conversationId),
    ).toBe(350);
  });

  it('sums the cost of the agent since a moment, leaving out older calls', async () => {
    await repository.record(aUsage(100, new Date('2026-12-03T23:00:00Z')));
    await repository.record(aUsage(250, new Date('2026-12-04T10:00:00Z')));

    expect(
      await repository.costOfAgentSince(
        businessId,
        agent.id,
        new Date('2026-12-04T03:00:00Z'),
      ),
    ).toBe(250);
  });

  it('sums zero when nothing was spent', async () => {
    expect(
      await repository.costOfConversation(businessId, conversationId),
    ).toBe(0);
  });

  describe('insights', () => {
    const from = new Date('2026-11-20T03:00:00Z');
    const to = new Date('2026-11-21T03:00:00Z');

    async function anotherConversation(): Promise<string> {
      const now = new Date();
      const otherContactId = '00000000-0000-7000-8000-0000000000c2';
      const otherConversationId = '00000000-0000-7000-8000-0000000000c3';
      await database.db.insert(contacts).values({
        businessId,
        id: otherContactId,
        channelConnectionId,
        address: '100000000000002@lid',
        channelDetails: { channel: 'whatsapp' },
        createdAt: now,
        updatedAt: now,
      });
      await database.db.insert(conversations).values({
        businessId,
        id: otherConversationId,
        channelConnectionId,
        contactId: otherContactId,
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      });
      return otherConversationId;
    }

    it('sums cost and tokens of the window and tells when recording started', async () => {
      const other = await anotherConversation();
      const first = new Date('2026-11-18T12:00:00Z');
      await repository.record(aUsage(9_000_000, first));
      await repository.record(
        aUsage(1_000_000, new Date('2026-11-20T10:00:00Z')),
      );
      await repository.record(
        aUsage(2_000_000, new Date('2026-11-20T11:00:00Z')),
      );
      await repository.record(
        new Usage({
          ...aUsage(420_000, new Date('2026-11-20T12:00:00Z')),
          conversationId: other,
        }),
      );

      expect(await repository.insights(businessId, from, to)).toEqual({
        costMicroUsd: 3_420_000,
        promptTokens: 3 * 194,
        completionTokens: 3 * 12,
        conversationsWithUsage: 2,
        recordedSince: first,
      });
    });

    it('returns zeros and no start for a business without usage', async () => {
      expect(await repository.insights(businessId, from, to)).toEqual({
        costMicroUsd: 0,
        promptTokens: 0,
        completionTokens: 0,
        conversationsWithUsage: 0,
        recordedSince: null,
      });
    });

    it('ignores other businesses', async () => {
      await repository.record(
        aUsage(1_000_000, new Date('2026-11-20T10:00:00Z')),
      );

      expect(
        await repository.insights(
          '00000000-0000-7000-8000-00000000b002',
          from,
          to,
        ),
      ).toMatchObject({ costMicroUsd: 0, recordedSince: null });
    });
  });
});
