import {
  foreignKey,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { agents } from './agents.schema.js';
import { skills } from './skills.schema.js';

export const agentSkills = pgTable(
  'agent_skills',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    agentId: uuid('agent_id').notNull(),
    skillId: uuid('skill_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'agent_skills_agent_business_fk',
      columns: [table.agentId, table.businessId],
      foreignColumns: [agents.id, agents.businessId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'agent_skills_skill_business_fk',
      columns: [table.skillId, table.businessId],
      foreignColumns: [skills.id, skills.businessId],
    }).onDelete('cascade'),
    index('agent_skills_business_id_idx').on(table.businessId),
    uniqueIndex('agent_skills_agent_id_skill_id_key').on(
      table.agentId,
      table.skillId,
    ),
    index('agent_skills_skill_id_idx').on(table.skillId),
  ],
);
