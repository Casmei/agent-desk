import {
  bigint,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { agentRuns } from '../../agent/infrastructure/agent-runs.schema.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { conversations } from '../../conversations/infrastructure/conversations.schema.js';

export const usages = pgTable(
  'usages',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    agentRunId: uuid('agent_run_id').notNull(),
    conversationId: uuid('conversation_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    model: text('model').notNull(),
    promptTokens: integer('prompt_tokens').notNull(),
    completionTokens: integer('completion_tokens').notNull(),
    costMicroUsd: bigint('cost_micro_usd', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'usages_agent_run_business_fk',
      columns: [table.agentRunId, table.businessId],
      foreignColumns: [agentRuns.id, agentRuns.businessId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'usages_conversation_business_fk',
      columns: [table.conversationId, table.businessId],
      foreignColumns: [conversations.id, conversations.businessId],
    }),
    foreignKey({
      name: 'usages_agent_business_fk',
      columns: [table.agentId, table.businessId],
      foreignColumns: [agents.id, agents.businessId],
    }),
    index('usages_business_id_idx').on(table.businessId),
    index('usages_business_id_created_at_idx').on(
      table.businessId,
      table.createdAt,
    ),
    index('usages_agent_run_id_idx').on(table.agentRunId),
    index('usages_conversation_id_idx').on(table.conversationId),
    index('usages_agent_id_created_at_idx').on(table.agentId, table.createdAt),
  ],
);
