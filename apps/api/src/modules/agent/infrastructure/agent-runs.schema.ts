import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { conversations } from '../../conversations/infrastructure/conversations.schema.js';
import type {
  AgentRunDiscardReason,
  AgentRunStatus,
} from '../domain/agent-run.entity.js';
import { agents } from './agents.schema.js';

export const agentRuns = pgTable(
  'agent_runs',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    conversationId: uuid('conversation_id').notNull(),
    agentId: uuid('agent_id').notNull(),
    status: text('status').$type<AgentRunStatus>().notNull(),
    batchUntil: timestamp('batch_until', { withTimezone: true }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    discardReason: text('discard_reason').$type<AgentRunDiscardReason>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'agent_runs_conversation_business_fk',
      columns: [table.conversationId, table.businessId],
      foreignColumns: [conversations.id, conversations.businessId],
    }),
    foreignKey({
      name: 'agent_runs_agent_business_fk',
      columns: [table.agentId, table.businessId],
      foreignColumns: [agents.id, agents.businessId],
    }),
    index('agent_runs_business_id_idx').on(table.businessId),
    index('agent_runs_business_id_started_at_idx').on(
      table.businessId,
      table.startedAt,
    ),
    unique('agent_runs_id_business_id_unique').on(table.id, table.businessId),
    uniqueIndex('agent_runs_conversation_id_key')
      .on(table.conversationId)
      .where(sql`${table.status} = 'running'`),
    index('agent_runs_conversation_id_idx').on(
      table.conversationId,
      table.startedAt,
    ),
    index('agent_runs_agent_id_idx').on(table.agentId),
    check(
      'agent_runs_status_discard_reason_check',
      sql`(${table.status} = 'discarded') = (${table.discardReason} is not null)`,
    ),
  ],
);
