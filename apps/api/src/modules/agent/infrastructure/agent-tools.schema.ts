import {
  foreignKey,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { tools } from '../../tools/infrastructure/tools.schema.js';
import { agents } from './agents.schema.js';

export const agentTools = pgTable(
  'agent_tools',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    agentId: uuid('agent_id').notNull(),
    toolId: uuid('tool_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'agent_tools_agent_business_fk',
      columns: [table.agentId, table.businessId],
      foreignColumns: [agents.id, agents.businessId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'agent_tools_tool_business_fk',
      columns: [table.toolId, table.businessId],
      foreignColumns: [tools.id, tools.businessId],
    }).onDelete('cascade'),
    index('agent_tools_business_id_idx').on(table.businessId),
    uniqueIndex('agent_tools_agent_id_tool_id_key').on(
      table.agentId,
      table.toolId,
    ),
    index('agent_tools_tool_id_idx').on(table.toolId),
  ],
);
