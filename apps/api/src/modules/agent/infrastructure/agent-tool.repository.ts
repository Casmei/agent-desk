import { randomUUIDv7 } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { AgentToolPort } from '../application/agent-tool.port.js';
import { agentTools } from './agent-tools.schema.js';

@Injectable()
export class AgentToolRepository implements AgentToolPort {
  constructor(private readonly database: DatabaseClient) {}

  async associate(
    businessId: string,
    agentId: string,
    toolId: string,
  ): Promise<void> {
    const now = new Date();
    await this.database.db
      .insert(agentTools)
      .values({
        id: randomUUIDv7(),
        businessId,
        agentId,
        toolId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: [agentTools.agentId, agentTools.toolId] });
  }

  async dissociate(
    businessId: string,
    agentId: string,
    toolId: string,
  ): Promise<void> {
    await this.database.db
      .delete(agentTools)
      .where(
        and(
          eq(agentTools.businessId, businessId),
          eq(agentTools.agentId, agentId),
          eq(agentTools.toolId, toolId),
        ),
      );
  }

  async toolIdsOf(businessId: string, agentId: string): Promise<string[]> {
    const rows = await this.database.db
      .select({ toolId: agentTools.toolId })
      .from(agentTools)
      .where(
        and(
          eq(agentTools.businessId, businessId),
          eq(agentTools.agentId, agentId),
        ),
      )
      .orderBy(asc(agentTools.createdAt), asc(agentTools.id));
    return rows.map(({ toolId }) => toolId);
  }
}
