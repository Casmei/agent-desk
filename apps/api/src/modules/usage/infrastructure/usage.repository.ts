import { Injectable } from '@nestjs/common';
import { and, countDistinct, eq, gte, lt, min, sum } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { type UsageInsights, UsagePort } from '../application/usage.port.js';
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

  async insights(
    businessId: string,
    from: Date,
    to: Date,
  ): Promise<UsageInsights> {
    const [[spent], [first]] = await Promise.all([
      this.database.db
        .select({
          costMicroUsd: sum(usages.costMicroUsd).mapWith(Number),
          promptTokens: sum(usages.promptTokens).mapWith(Number),
          completionTokens: sum(usages.completionTokens).mapWith(Number),
          conversationsWithUsage: countDistinct(usages.conversationId),
        })
        .from(usages)
        .where(
          and(
            eq(usages.businessId, businessId),
            gte(usages.createdAt, from),
            lt(usages.createdAt, to),
          ),
        ),
      this.database.db
        .select({ recordedSince: min(usages.createdAt) })
        .from(usages)
        .where(eq(usages.businessId, businessId)),
    ]);
    return {
      costMicroUsd: spent?.costMicroUsd ?? 0,
      promptTokens: spent?.promptTokens ?? 0,
      completionTokens: spent?.completionTokens ?? 0,
      conversationsWithUsage: spent?.conversationsWithUsage ?? 0,
      recordedSince: first?.recordedSince ?? null,
    };
  }
}
