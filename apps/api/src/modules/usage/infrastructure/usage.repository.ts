import { Injectable } from '@nestjs/common';
import { and, eq, gte, sum } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { UsagePort } from '../application/usage.port.js';
import type { Usage } from '../domain/usage.entity.js';
import { usages } from './usages.schema.js';

@Injectable()
export class UsageRepository implements UsagePort {
  constructor(private readonly database: DatabaseClient) {}

  async record(usage: Usage): Promise<void> {
    await this.database.db.insert(usages).values({
      id: usage.id,
      businessId: usage.businessId,
      agentRunId: usage.agentRunId,
      conversationId: usage.conversationId,
      agentId: usage.agentId,
      model: usage.model,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      costMicroUsd: usage.costMicroUsd,
      createdAt: usage.createdAt,
      updatedAt: usage.updatedAt,
    });
  }

  async costOfConversation(
    businessId: string,
    conversationId: string,
  ): Promise<number> {
    const [row] = await this.database.db
      .select({ cost: sum(usages.costMicroUsd).mapWith(Number) })
      .from(usages)
      .where(
        and(
          eq(usages.businessId, businessId),
          eq(usages.conversationId, conversationId),
        ),
      );
    return row?.cost ?? 0;
  }

  async costOfAgentSince(
    businessId: string,
    agentId: string,
    since: Date,
  ): Promise<number> {
    const [row] = await this.database.db
      .select({ cost: sum(usages.costMicroUsd).mapWith(Number) })
      .from(usages)
      .where(
        and(
          eq(usages.businessId, businessId),
          eq(usages.agentId, agentId),
          gte(usages.createdAt, since),
        ),
      );
    return row?.cost ?? 0;
  }
}
