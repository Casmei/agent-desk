import {
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { tools } from '../../tools/infrastructure/tools.schema.js';
import { agents } from './agents.schema.js';

export const agentTools = pgTable(
  'agent_tools',
  {
    id: uuid('id').primaryKey(),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    toolId: uuid('tool_id')
      .notNull()
      .references(() => tools.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('agent_tools_agent_id_tool_id_key').on(
      table.agentId,
      table.toolId,
    ),
    index('agent_tools_tool_id_idx').on(table.toolId),
  ],
);
