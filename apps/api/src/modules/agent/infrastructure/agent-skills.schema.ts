import {
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { agents } from './agents.schema.js';
import { skills } from './skills.schema.js';

export const agentSkills = pgTable(
  'agent_skills',
  {
    id: uuid('id').primaryKey(),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    skillId: uuid('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('agent_skills_agent_id_skill_id_key').on(
      table.agentId,
      table.skillId,
    ),
    index('agent_skills_skill_id_idx').on(table.skillId),
  ],
);
