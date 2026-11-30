import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { sql } from 'drizzle-orm';
import { agentRuns } from '../../agent/infrastructure/agent-runs.schema.js';
import type { ToolCallStatus } from '../domain/tool-call.entity.js';
import { tools } from './tools.schema.js';

export const toolCalls = pgTable(
  'tool_calls',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    agentRunId: uuid('agent_run_id').notNull(),
    toolId: uuid('tool_id').references(() => tools.id, {
      onDelete: 'set null',
    }),
    toolName: text('tool_name').notNull(),
    arguments: jsonb('arguments').$type<Record<string, unknown>>().notNull(),
    status: text('status').$type<ToolCallStatus>().notNull(),
    response: text('response'),
    error: text('error'),
    durationMs: integer('duration_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'tool_calls_agent_run_business_fk',
      columns: [table.agentRunId, table.businessId],
      foreignColumns: [agentRuns.id, agentRuns.businessId],
    }).onDelete('cascade'),
    index('tool_calls_business_id_idx').on(table.businessId),
    index('tool_calls_agent_run_id_idx').on(table.agentRunId),
    index('tool_calls_tool_id_idx').on(table.toolId),
    check(
      'tool_calls_status_error_check',
      sql`(${table.status} = 'failed') = (${table.error} is not null)`,
    ),
  ],
);
