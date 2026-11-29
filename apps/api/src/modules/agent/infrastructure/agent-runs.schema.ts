import { sql } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { conversations } from '../../conversations/infrastructure/conversations.schema.js';
import type { AgentRunStatus } from '../domain/agent-run.entity.js';
import { agents } from './agents.schema.js';

export const agentRuns = pgTable(
  'agent_runs',
  {
    id: uuid('id').primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id),
    status: text('status').$type<AgentRunStatus>().notNull(),
    batchUntil: timestamp('batch_until', { withTimezone: true }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('agent_runs_conversation_id_key')
      .on(table.conversationId)
      .where(sql`${table.status} = 'running'`),
    index('agent_runs_conversation_id_idx').on(
      table.conversationId,
      table.startedAt,
    ),
    index('agent_runs_agent_id_idx').on(table.agentId),
  ],
);
