import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { CredentialType } from '../domain/credential.entity.js';

export const credentials = pgTable('credentials', {
  id: uuid('id').primaryKey(),
  type: text('type').$type<CredentialType>().notNull(),
  name: text('name').notNull(),
  settings: jsonb('settings').$type<Record<string, unknown>>().notNull(),
  secretsEncrypted: text('secrets_encrypted').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});
