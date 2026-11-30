import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import type { CredentialType } from '../domain/credential.entity.js';

export const credentials = pgTable(
  'credentials',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    type: text('type').$type<CredentialType>().notNull(),
    name: text('name').notNull(),
    settings: jsonb('settings').$type<Record<string, unknown>>().notNull(),
    secretsEncrypted: text('secrets_encrypted').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('credentials_business_id_idx').on(table.businessId),
    // Target of the composite foreign keys that keep an owner in the business of its credential.
    unique('credentials_id_business_id_unique').on(table.id, table.businessId),
  ],
);
