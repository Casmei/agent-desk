import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import type { ToolMethod } from '../domain/tool.entity.js';

export const tools = pgTable(
  'tools',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    parameters: jsonb('parameters').$type<Record<string, unknown>>().notNull(),
    method: text('method').$type<ToolMethod>().notNull(),
    url: text('url').notNull(),
    credentialId: uuid('credential_id').references(() => credentials.id, {
      onDelete: 'restrict',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('tools_name_key').on(table.name),
    index('tools_credential_id_idx').on(table.credentialId),
  ],
);
