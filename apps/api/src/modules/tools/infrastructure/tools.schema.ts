import {
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import type { ToolMethod } from '../domain/tool.entity.js';

export const tools = pgTable(
  'tools',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    name: text('name').notNull(),
    description: text('description').notNull(),
    parameters: jsonb('parameters').$type<Record<string, unknown>>().notNull(),
    method: text('method').$type<ToolMethod>().notNull(),
    url: text('url').notNull(),
    credentialId: uuid('credential_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'tools_credential_business_fk',
      columns: [table.credentialId, table.businessId],
      foreignColumns: [credentials.id, credentials.businessId],
    }).onDelete('restrict'),
    index('tools_business_id_idx').on(table.businessId),
    unique('tools_id_business_id_unique').on(table.id, table.businessId),
    uniqueIndex('tools_business_id_name_key').on(table.businessId, table.name),
    index('tools_credential_id_idx').on(table.credentialId),
  ],
);
