import { Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import {
  type AgentRunInsights,
  AgentRunPort,
} from '../application/agent-run.port.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import { agentRuns } from './agent-runs.schema.js';

type AgentRunRow = typeof agentRuns.$inferSelect;

@Injectable()
export class AgentRunRepository implements AgentRunPort {
  constructor(private readonly database: DatabaseClient) {}

  async insights(
    businessId: string,
    from: Date,
    to: Date,
  ): Promise<AgentRunInsights> {
    const finishedInWindow = and(
      eq(agentRuns.businessId, businessId),
      ne(agentRuns.status, 'running'),
      gte(agentRuns.startedAt, from),
      lt(agentRuns.startedAt, to),
    );
    const count = sql<number>`count(*)::int`;
    const [byStatus, discardsByReason] = await Promise.all([
      this.database.db
        .select({ status: agentRuns.status, count })
        .from(agentRuns)
        .where(finishedInWindow)
        .groupBy(agentRuns.status),
      this.database.db
        .select({ reason: agentRuns.discardReason, count })
        .from(agentRuns)
        .where(and(finishedInWindow, eq(agentRuns.status, 'discarded')))
        .groupBy(agentRuns.discardReason)
        .orderBy(desc(count), asc(agentRuns.discardReason)),
    ]);
    const countOf = (status: AgentRunRow['status']) =>
      byStatus.find((row) => row.status === status)?.count ?? 0;
    const completed = countOf('completed');
    const discarded = countOf('discarded');
    const failed = countOf('failed');
    return {
      total: completed + discarded + failed,
      completed,
      discarded,
      failed,
      // Discarded runs always have a reason (agent_runs_status_discard_reason_check).
      discardsByReason: discardsByReason.flatMap(({ reason, count }) =>
        reason ? [{ reason, count }] : [],
      ),
    };
  }

  async lastOf(
    businessId: string,
    conversationId: string,
  ): Promise<AgentRun | null> {
    const [row] = await this.database.db
      .select()
      .from(agentRuns)
      .where(
        and(
          eq(agentRuns.businessId, businessId),
          eq(agentRuns.conversationId, conversationId),
        ),
      )
      .orderBy(desc(agentRuns.startedAt), desc(agentRuns.id))
      .limit(1);
    return row ? toEntity(row) : null;
  }

  async startIfIdle(run: AgentRun): Promise<boolean> {
    // The partial unique index allows a single running run per conversation.
    const inserted = await this.database.db
      .insert(agentRuns)
      .values(toRow(run))
      .onConflictDoNothing({
        target: agentRuns.conversationId,
        where: sql`${agentRuns.status} = 'running'`,
      })
      .returning({ id: agentRuns.id });
    return inserted.length > 0;
  }

  async finish(run: AgentRun): Promise<void> {
    await this.database.db
      .update(agentRuns)
      .set({
        status: run.status,
        finishedAt: run.finishedAt,
        discardReason: run.discardReason,
        updatedAt: run.updatedAt,
      })
      .where(
        and(eq(agentRuns.businessId, run.businessId), eq(agentRuns.id, run.id)),
      );
  }

  async failStale(
    businessId: string,
    conversationId: string,
    startedBefore: Date,
  ): Promise<void> {
    const now = new Date();
    await this.database.db
      .update(agentRuns)
      .set({ status: 'failed', finishedAt: now, updatedAt: now })
      .where(
        and(
          eq(agentRuns.businessId, businessId),
          eq(agentRuns.conversationId, conversationId),
          eq(agentRuns.status, 'running'),
          lt(agentRuns.startedAt, startedBefore),
        ),
      );
  }

  async consecutiveSupersededOf(
    businessId: string,
    conversationId: string,
  ): Promise<number> {
    const latest = await this.database.db
      .select({ discardReason: agentRuns.discardReason })
      .from(agentRuns)
      .where(
        and(
          eq(agentRuns.businessId, businessId),
          eq(agentRuns.conversationId, conversationId),
          ne(agentRuns.status, 'running'),
        ),
      )
      .orderBy(desc(agentRuns.startedAt), desc(agentRuns.id))
      .limit(MAX_COUNTED_RUNS);
    const notSuperseded = latest.findIndex(
      (run) => run.discardReason !== 'superseded_by_new_message',
    );
    return notSuperseded === -1 ? latest.length : notSuperseded;
  }

  async findCompletedSince(
    businessId: string,
    conversationId: string,
    since: Date,
  ): Promise<AgentRun[]> {
    const rows = await this.database.db
      .select()
      .from(agentRuns)
      .where(
        and(
          eq(agentRuns.businessId, businessId),
          eq(agentRuns.conversationId, conversationId),
          eq(agentRuns.status, 'completed'),
          gte(agentRuns.startedAt, since),
        ),
      )
      .orderBy(asc(agentRuns.startedAt), asc(agentRuns.id));
    return rows.map(toEntity);
  }
}

// The agent allows at most 10 interruptions in a row, so older runs never change the answer.
const MAX_COUNTED_RUNS = 10;

function toRow(run: AgentRun): AgentRunRow {
  return {
    id: run.id,
    businessId: run.businessId,
    conversationId: run.conversationId,
    agentId: run.agentId,
    status: run.status,
    batchUntil: run.batchUntil,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    discardReason: run.discardReason,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
  };
}

function toEntity(row: AgentRunRow): AgentRun {
  return new AgentRun(row);
}
