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
import { Agent } from '../domain/agent.entity.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import { AgentRepository } from './agent.repository.js';
import { AgentRunRepository } from './agent-run.repository.js';
import { agentRuns } from './agent-runs.schema.js';
import { agents } from './agents.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const channelConnectionId = '00000000-0000-7000-8000-0000000000b1';
const contactId = '00000000-0000-7000-8000-0000000000b2';
const credentialId = '00000000-0000-7000-8000-0000000000b4';
const conversationId = '00000000-0000-7000-8000-0000000000b3';

describe('AgentRunRepository', () => {
  let app: INestApplication;
  let repository: AgentRunRepository;
  let database: DatabaseClient;
  let agent: Agent;

  async function clearTables() {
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
      providers: [AgentRunRepository, AgentRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(AgentRunRepository);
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
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  const aRun = (batchUntil: Date) =>
    AgentRun.start({
      businessId,
      conversationId,
      agentId: agent.id,
      batchUntil,
    });

  it('starts only one run at a time in a conversation', async () => {
    const started = await Promise.all([
      repository.startIfIdle(aRun(new Date(1000))),
      repository.startIfIdle(aRun(new Date(2000))),
    ]);

    expect(started.filter(Boolean)).toHaveLength(1);
    expect(await database.db.select().from(agentRuns)).toHaveLength(1);
  });

  it('reads the last run of the conversation', async () => {
    const run = aRun(new Date(1000));
    await repository.startIfIdle(run);

    expect(await repository.lastOf(businessId, conversationId)).toMatchObject({
      id: run.id,
      status: 'running',
      batchUntil: new Date(1000),
    });
  });

  it('frees the conversation once the run is finished', async () => {
    const run = aRun(new Date(1000));
    await repository.startIfIdle(run);

    await repository.finish(run.complete());

    expect(await repository.startIfIdle(aRun(new Date(2000)))).toBe(true);
    expect(await repository.lastOf(businessId, conversationId)).toMatchObject({
      batchUntil: new Date(2000),
    });
  });

  it('fails a run that has been running since before a moment', async () => {
    const stuck = aRun(new Date(1000));
    await repository.startIfIdle(stuck);

    await repository.failStale(
      businessId,
      conversationId,
      new Date(Date.now() + 1000),
    );

    const [row] = await database.db.select().from(agentRuns);
    expect(row).toMatchObject({ id: stuck.id, status: 'failed' });
    expect(row?.finishedAt).toBeInstanceOf(Date);
  });

  it('leaves a recent running run alone', async () => {
    await repository.startIfIdle(aRun(new Date(1000)));

    await repository.failStale(
      businessId,
      conversationId,
      new Date(Date.now() - 60_000),
    );

    const [row] = await database.db.select().from(agentRuns);
    expect(row?.status).toBe('running');
  });

  it('counts the runs superseded in a row, up to the last one that was not', async () => {
    const finishAs = async (end: (run: AgentRun) => AgentRun, at: number) => {
      const run = aRun(new Date(at));
      await repository.startIfIdle(run);
      await repository.finish(end(run));
    };
    await finishAs((run) => run.discard('superseded_by_new_message'), 1000);
    await finishAs((run) => run.complete(), 2000);
    await finishAs((run) => run.discard('superseded_by_new_message'), 3000);
    await finishAs((run) => run.discard('superseded_by_new_message'), 4000);

    expect(
      await repository.consecutiveSupersededOf(businessId, conversationId),
    ).toBe(2);
  });

  it('lists the completed runs of the conversation started since the given instant', async () => {
    const finishedAt = async (
      end: (run: AgentRun) => AgentRun,
      startedAt: number,
    ) => {
      const run = new AgentRun({
        ...aRun(new Date(startedAt)),
        startedAt: new Date(startedAt),
      });
      await repository.startIfIdle(run);
      const finished = end(run);
      await repository.finish(finished);
      return finished;
    };
    await finishedAt((run) => run.complete(), 1000);
    const completed = await finishedAt((run) => run.complete(), 3000);
    await finishedAt((run) => run.discard('superseded_by_new_message'), 4000);
    await finishedAt((run) => run.fail(), 5000);
    await repository.startIfIdle(
      new AgentRun({ ...aRun(new Date(6000)), startedAt: new Date(6000) }),
    );

    const listed = await repository.findCompletedSince(
      businessId,
      conversationId,
      new Date(2000),
    );

    expect(listed.map((run) => run.id)).toEqual([completed.id]);
  });

  describe('insights', () => {
    const from = new Date('2026-11-20T03:00:00Z');
    const to = new Date('2026-11-21T03:00:00Z');

    async function aRunStartedAt(
      startedAt: string,
      end?: (run: AgentRun) => AgentRun,
    ) {
      const run = new AgentRun({
        ...aRun(new Date(startedAt)),
        startedAt: new Date(startedAt),
      });
      await repository.startIfIdle(run);
      if (end) await repository.finish(end(run));
    }

    it('counts finished runs of the window by status and discards by reason', async () => {
      await aRunStartedAt('2026-11-20T10:00:00Z', (run) => run.complete());
      await aRunStartedAt('2026-11-20T10:05:00Z', (run) => run.complete());
      await aRunStartedAt('2026-11-20T10:10:00Z', (run) => run.fail());
      await aRunStartedAt('2026-11-20T10:15:00Z', (run) =>
        run.discard('superseded_by_new_message'),
      );
      await aRunStartedAt('2026-11-20T10:20:00Z', (run) =>
        run.discard('human_takeover'),
      );
      await aRunStartedAt('2026-11-19T10:00:00Z', (run) => run.complete());
      await aRunStartedAt('2026-11-20T11:00:00Z');

      const insights = await repository.insights(businessId, from, to);

      expect(insights).toMatchObject({
        total: 5,
        completed: 2,
        discarded: 2,
        failed: 1,
      });
      expect(insights.discardsByReason).toEqual(
        expect.arrayContaining([
          { reason: 'superseded_by_new_message', count: 1 },
          { reason: 'human_takeover', count: 1 },
        ]),
      );
      expect(insights.discardsByReason).toHaveLength(2);
    });

    it('ignores other businesses', async () => {
      await aRunStartedAt('2026-11-20T10:00:00Z', (run) => run.complete());

      expect(
        await repository.insights(
          '00000000-0000-7000-8000-00000000b002',
          from,
          to,
        ),
      ).toEqual({
        total: 0,
        completed: 0,
        discarded: 0,
        failed: 0,
        discardsByReason: [],
      });
    });
  });
});
