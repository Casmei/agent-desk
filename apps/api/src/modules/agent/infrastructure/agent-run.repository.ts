import { Injectable } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { AgentRunPort } from '../application/agent-run.port.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import { agentRuns } from './agent-runs.schema.js';

type AgentRunRow = typeof agentRuns.$inferSelect;

@Injectable()
export class AgentRunRepository implements AgentRunPort {
  constructor(private readonly database: DatabaseClient) {}

  async lastOf(conversationId: string): Promise<AgentRun | null> {
    const [row] = await this.database.db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.conversationId, conversationId))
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
}

function toRow(run: AgentRun): AgentRunRow {
  return {
    id: run.id,
    conversationId: run.conversationId,
    agentId: run.agentId,
    status: run.status,
    batchUntil: run.batchUntil,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
  };
}

function toEntity(row: AgentRunRow): AgentRun {
  return new AgentRun(row);
}
