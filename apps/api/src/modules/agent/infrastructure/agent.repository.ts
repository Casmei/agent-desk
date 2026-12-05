import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { AgentPort } from '../application/agent.port.js';
import { Agent } from '../domain/agent.entity.js';
import { agents } from './agents.schema.js';

type AgentRow = typeof agents.$inferSelect;

@Injectable()
export class AgentRepository implements AgentPort {
  constructor(private readonly database: DatabaseClient) {}

  async list(businessId: string): Promise<Agent[]> {
    const rows = await this.database.db
      .select()
      .from(agents)
      .where(eq(agents.businessId, businessId))
      .orderBy(agents.createdAt);
    return rows.map(toEntity);
  }

  async findById(businessId: string, id: string): Promise<Agent | null> {
    const [row] = await this.database.db
      .select()
      .from(agents)
      .where(and(eq(agents.businessId, businessId), eq(agents.id, id)));
    return row ? toEntity(row) : null;
  }

  async save(agent: Agent): Promise<void> {
    const { id, createdAt, ...changes } = toRow(agent);
    await this.database.db
      .insert(agents)
      .values({ id, createdAt, ...changes })
      .onConflictDoUpdate({ target: agents.id, set: changes });
  }
}

function toRow(agent: Agent): AgentRow {
  return {
    id: agent.id,
    businessId: agent.businessId,
    name: agent.name,
    model: agent.model,
    instructions: agent.instructions,
    historyMessageCount: agent.historyMessageCount,
    maxIterations: agent.maxIterations,
    maxInterruptions: agent.maxInterruptions,
    takesNewConversations: agent.takesNewConversations,
    credentialId: agent.credentialId,
    spendingLimitPerConversationMicroUsd:
      agent.spendingLimitPerConversationMicroUsd,
    spendingLimitPerDayMicroUsd: agent.spendingLimitPerDayMicroUsd,
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt,
  };
}

function toEntity(row: AgentRow): Agent {
  return new Agent(row);
}
